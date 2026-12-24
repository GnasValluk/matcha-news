/**
 * Truy vấn trang chuyên mục / tag / tác giả (server-only) + cache ISR (P2-06).
 *
 * - ISR fallback 300 giây; tag `posts`, `sitemap` và tag động
 *   `category:{slug}` / `tag:{slug}` / `author:{slug}`.
 * - Chỉ lấy bài `published` + `public` + `published_at <= now()`.
 * - Chạy query tuần tự (không `Promise.all`) để tránh pipeline nhiều truy vấn
 *   trên một kết nối qua pooler.
 * - Thiếu env DB (CI build) hoặc DB lỗi → trả `null`/`[]` an toàn, chỉ log tên lỗi.
 */
import { cache } from "react";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { unstable_cache } from "next/cache";
import { getDb } from "@/db";
import { categories, media, postTags, posts, profiles, tags } from "@/db/schema";
import { isValidSlug } from "@/lib/slug";
import { buildAuthorPageData, buildCategoryPageData, buildTagPageData } from "./model";
import type { PageParam } from "@/lib/pagination";
import type {
  AuthorPageData,
  CategoryPageData,
  TagPageData,
  TaxonomyAuthorBase,
  TaxonomyCategoryBase,
  TaxonomyKind,
  TaxonomyPostRecord,
  TaxonomyProfileRecord,
  TaxonomyTagBase,
} from "./types";

export const TAXONOMY_REVALIDATE_SECONDS = 300;
export const TAXONOMY_BASE_CACHE_TAGS = ["posts", "sitemap"] as const;
export const TAXONOMY_POST_LIMIT = 500;
const AUTHOR_ROLES = ["author", "editor", "admin"] as const;
const avatarMedia = alias(media, "taxonomy_avatar_media");

export function buildCategoryCacheTags(slug: string): string[] {
  return [...TAXONOMY_BASE_CACHE_TAGS, `category:${slug}`];
}

export function buildTagCacheTags(slug: string): string[] {
  return [...TAXONOMY_BASE_CACHE_TAGS, `tag:${slug}`];
}

export function buildAuthorCacheTags(slug: string): string[] {
  return [...TAXONOMY_BASE_CACHE_TAGS, `author:${slug}`];
}

const postColumns = {
  id: posts.id,
  slug: posts.slug,
  title: posts.title,
  dek: posts.dek,
  excerpt: posts.excerpt,
  status: posts.status,
  visibility: posts.visibility,
  publishedAt: posts.publishedAt,
  readingMinutes: posts.readingMinutes,
  categorySlug: categories.slug,
  categoryName: categories.name,
  authorName: profiles.displayName,
  coverUrl: media.url,
  coverAlt: media.altText,
  coverCredit: media.credit,
} as const;

function publicFilter() {
  return and(
    eq(posts.status, "published"),
    eq(posts.visibility, "public"),
    sql`${posts.publishedAt} <= now()`,
  );
}

function toPostRecord(row: {
  id: string;
  slug: string;
  title: string;
  dek: string;
  excerpt: string;
  status: string;
  visibility: string;
  publishedAt: Date | null;
  readingMinutes: number;
  categorySlug: string;
  categoryName: string;
  authorName: string | null;
  coverUrl: string | null;
  coverAlt: string | null;
  coverCredit: string | null;
}): TaxonomyPostRecord {
  return {
    ...row,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
  };
}

async function queryCategoryBase(slug: string): Promise<TaxonomyCategoryBase | null> {
  const db = getDb();
  const categoryRows = await db
    .select({
      id: categories.id,
      slug: categories.slug,
      name: categories.name,
      description: categories.description,
      seoTitle: categories.seoTitle,
      seoDescription: categories.seoDescription,
    })
    .from(categories)
    .where(eq(categories.slug, slug))
    .limit(1);
  const category = categoryRows[0];
  if (!category) return null;

  const postRows = await db
    .select(postColumns)
    .from(posts)
    .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
    .leftJoin(profiles, eq(posts.authorId, profiles.id))
    .leftJoin(media, and(eq(posts.coverMediaId, media.id), eq(media.status, "active")))
    .where(and(publicFilter(), eq(posts.primaryCategoryId, category.id)))
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(TAXONOMY_POST_LIMIT);

  return { category, posts: postRows.map(toPostRecord) };
}

async function queryTagBase(slug: string): Promise<TaxonomyTagBase | null> {
  const db = getDb();
  const tagRows = await db
    .select({
      id: tags.id,
      slug: tags.slug,
      name: tags.name,
      description: tags.description,
    })
    .from(tags)
    .where(eq(tags.slug, slug))
    .limit(1);
  const tag = tagRows[0];
  if (!tag) return null;

  const postRows = await db
    .select(postColumns)
    .from(postTags)
    .innerJoin(posts, eq(postTags.postId, posts.id))
    .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
    .leftJoin(profiles, eq(posts.authorId, profiles.id))
    .leftJoin(media, and(eq(posts.coverMediaId, media.id), eq(media.status, "active")))
    .where(and(publicFilter(), eq(postTags.tagId, tag.id)))
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(TAXONOMY_POST_LIMIT);

  return { tag, posts: postRows.map(toPostRecord) };
}

async function queryAuthorBase(slug: string): Promise<TaxonomyAuthorBase | null> {
  const db = getDb();
  const profileRows = await db
    .select({
      id: profiles.id,
      slug: profiles.slug,
      displayName: profiles.displayName,
      bio: profiles.bio,
      expertise: profiles.expertise,
      socialLinks: profiles.socialLinks,
      role: profiles.role,
      avatarUrl: avatarMedia.url,
      avatarAlt: avatarMedia.altText,
      avatarWidth: avatarMedia.width,
      avatarHeight: avatarMedia.height,
    })
    .from(profiles)
    .leftJoin(
      avatarMedia,
      and(eq(profiles.avatarMediaId, avatarMedia.id), eq(avatarMedia.status, "active")),
    )
    .where(and(eq(profiles.slug, slug), inArray(profiles.role, [...AUTHOR_ROLES])))
    .limit(1);
  const row = profileRows[0];
  if (!row) return null;

  const postRows = await db
    .select(postColumns)
    .from(posts)
    .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
    .leftJoin(profiles, eq(posts.authorId, profiles.id))
    .leftJoin(media, and(eq(posts.coverMediaId, media.id), eq(media.status, "active")))
    .where(and(publicFilter(), eq(posts.authorId, row.id)))
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(TAXONOMY_POST_LIMIT);

  const profile: TaxonomyProfileRecord = {
    id: row.id,
    slug: row.slug,
    displayName: row.displayName,
    bio: row.bio,
    expertise: row.expertise,
    socialLinks: row.socialLinks,
    role: row.role,
    avatar: row.avatarUrl
      ? {
          url: row.avatarUrl,
          altText: row.avatarAlt,
          width: row.avatarWidth,
          height: row.avatarHeight,
        }
      : null,
  };

  return { profile, posts: postRows.map(toPostRecord) };
}

function logUnavailable(kind: TaxonomyKind, error: unknown): void {
  const code = error instanceof Error ? error.name : "unknown";
  console.error(`[taxonomy] ${kind} data source unavailable (${code}); serving not found safely.`);
}

function logSlugListUnavailable(kind: TaxonomyKind, error: unknown): void {
  const code = error instanceof Error ? error.name : "unknown";
  console.error(
    `[taxonomy] ${kind} slug list unavailable (${code}); falling back to on-demand rendering.`,
  );
}

const loadCategoryBase = cache(async (slug: string): Promise<TaxonomyCategoryBase | null> => {
  if (!isValidSlug(slug)) return null;
  try {
    const getCached = unstable_cache(
      () => queryCategoryBase(slug),
      ["taxonomy-category-v1", slug],
      { revalidate: TAXONOMY_REVALIDATE_SECONDS, tags: buildCategoryCacheTags(slug) },
    );
    return await getCached();
  } catch (error) {
    logUnavailable("category", error);
    return null;
  }
});

const loadTagBase = cache(async (slug: string): Promise<TaxonomyTagBase | null> => {
  if (!isValidSlug(slug)) return null;
  try {
    const getCached = unstable_cache(() => queryTagBase(slug), ["taxonomy-tag-v1", slug], {
      revalidate: TAXONOMY_REVALIDATE_SECONDS,
      tags: buildTagCacheTags(slug),
    });
    return await getCached();
  } catch (error) {
    logUnavailable("tag", error);
    return null;
  }
});

const loadAuthorBase = cache(async (slug: string): Promise<TaxonomyAuthorBase | null> => {
  if (!isValidSlug(slug)) return null;
  try {
    const getCached = unstable_cache(() => queryAuthorBase(slug), ["taxonomy-author-v1", slug], {
      revalidate: TAXONOMY_REVALIDATE_SECONDS,
      tags: buildAuthorCacheTags(slug),
    });
    return await getCached();
  } catch (error) {
    logUnavailable("author", error);
    return null;
  }
});

/** Trang chuyên mục theo slug + `?page=`; `null` khi slug sai/không tồn tại hoặc DB lỗi. */
export async function getCategoryPage(
  slug: string,
  page?: PageParam,
): Promise<CategoryPageData | null> {
  const base = await loadCategoryBase(slug);
  if (!base) return null;
  return buildCategoryPageData(base, { page });
}

/** Trang tag theo slug + `?page=`; `null` khi slug sai/không tồn tại hoặc DB lỗi. */
export async function getTagPage(slug: string, page?: PageParam): Promise<TagPageData | null> {
  const base = await loadTagBase(slug);
  if (!base) return null;
  return buildTagPageData(base, { page });
}

/** Trang tác giả theo slug + `?page=`; `null` khi slug sai/không tồn tại hoặc DB lỗi. */
export async function getAuthorPage(
  slug: string,
  page?: PageParam,
): Promise<AuthorPageData | null> {
  const base = await loadAuthorBase(slug);
  if (!base) return null;
  return buildAuthorPageData(base, { page });
}

async function queryCategorySlugs(): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ slug: categories.slug })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.id))
    .limit(500);
  return rows.map((row) => row.slug);
}

async function queryTagSlugs(): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ slug: tags.slug })
    .from(tags)
    .orderBy(asc(tags.name), asc(tags.id))
    .limit(500);
  return rows.map((row) => row.slug);
}

async function queryAuthorSlugs(): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ slug: profiles.slug })
    .from(profiles)
    .where(inArray(profiles.role, [...AUTHOR_ROLES]))
    .orderBy(asc(profiles.displayName), asc(profiles.id))
    .limit(500);
  return rows.map((row) => row.slug);
}

/** Slug chuyên mục cho `generateStaticParams`; lỗi DB → mảng rỗng an toàn. */
export async function getCategorySlugs(): Promise<string[]> {
  try {
    return await queryCategorySlugs();
  } catch (error) {
    logSlugListUnavailable("category", error);
    return [];
  }
}

/** Slug tag cho `generateStaticParams`; lỗi DB → mảng rỗng an toàn. */
export async function getTagSlugs(): Promise<string[]> {
  try {
    return await queryTagSlugs();
  } catch (error) {
    logSlugListUnavailable("tag", error);
    return [];
  }
}

/** Slug tác giả cho `generateStaticParams`; lỗi DB → mảng rỗng an toàn. */
export async function getAuthorSlugs(): Promise<string[]> {
  try {
    return await queryAuthorSlugs();
  } catch (error) {
    logSlugListUnavailable("author", error);
    return [];
  }
}
