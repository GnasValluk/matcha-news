/**
 * Truy vấn dữ liệu cho SEO routes (server-only, P2-10): sitemap posts/categories/
 * authors/news, feed 50 bài mới nhất, dữ liệu `llms.txt`.
 *
 * - Cache `unstable_cache`: sitemap 300s tag `sitemap`+`posts`; feed 300s tag
 *   `feed`+`posts`; llms 3600s tag `llms`+`posts`+`pages`.
 * - Chỉ lấy bài `published` + `public` + `published_at <= now()`.
 *   Sitemap posts/news loại bài `noindex`; category/author dùng đúng
 *   `evaluateCategoryIndexability` / `evaluateAuthorIndexability` như trang.
 * - Chạy query tuần tự (không `Promise.all`) để tránh pipeline nhiều truy vấn
 *   trên một kết nối qua pooler.
 * - Thiếu env DB (CI build) hoặc DB lỗi → trả mảng rỗng an toàn, chỉ log tên lỗi.
 */
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { getDb } from "@/db";
import { categories, postTags, posts, profiles, tags } from "@/db/schema";
import {
  evaluateAuthorIndexability,
  evaluateCategoryIndexability,
} from "@/features/seo/indexability";
import { latestIsoDate, toIsoOrNull } from "./sitemap-model";
import type {
  NewsSitemapEntry,
  SitemapAuthorEntry,
  SitemapCategoryEntry,
  SitemapPostEntry,
} from "./sitemap-model";
import type { FeedPostRecord } from "./feed-model";

export const SEO_SITEMAP_REVALIDATE_SECONDS = 300;
export const SEO_FEED_REVALIDATE_SECONDS = 300;
export const SEO_LLMS_REVALIDATE_SECONDS = 3600;
export const SEO_SITEMAP_CACHE_TAGS = ["sitemap", "posts"] as const;
export const SEO_FEED_CACHE_TAGS = ["feed", "posts"] as const;
export const SEO_LLMS_CACHE_TAGS = ["llms", "posts", "pages"] as const;

export const SITEMAP_URL_LIMIT = 50_000;
export const FEED_ITEM_LIMIT = 50;
export const NEWS_SITEMAP_LIMIT = 1_000;
export const NEWS_WINDOW_HOURS = 48;
export const LLMS_POST_LIMIT = 12;

/** Bài thời sự được vào News sitemap (docs/04 §2.3); loại opinion/feature/evergreen. */
export const NEWS_ARTICLE_TYPES = ["news", "radar", "explainer"] as const;

const AUTHOR_ROLES = ["author", "editor", "admin"] as const;

export interface LlmsCategoryRecord {
  slug: string;
  name: string;
  description: string | null;
}

export interface LlmsPostRecord {
  slug: string;
  title: string;
  excerpt: string;
  dek: string;
  categoryName: string;
  publishedAt: string | null;
}

export interface LlmsData {
  categories: LlmsCategoryRecord[];
  posts: LlmsPostRecord[];
}

function publicFilter() {
  return and(
    eq(posts.status, "published"),
    eq(posts.visibility, "public"),
    sql`${posts.publishedAt} <= now()`,
  );
}

function logUnavailable(resource: string, error: unknown): void {
  const code = error instanceof Error ? error.name : "unknown";
  console.error(`[seo] ${resource} unavailable (${code}); serving empty result safely.`);
}

function cachedEmptyOnError<T>(resource: string, empty: () => T, loader: () => Promise<T>) {
  return async (): Promise<T> => {
    try {
      return await loader();
    } catch (error) {
      logUnavailable(resource, error);
      return empty();
    }
  };
}

async function querySitemapPosts(): Promise<SitemapPostEntry[]> {
  const db = getDb();
  const rows = await db
    .select({
      slug: posts.slug,
      contentUpdatedAt: posts.contentUpdatedAt,
      publishedAt: posts.publishedAt,
    })
    .from(posts)
    .where(and(publicFilter(), eq(posts.noindex, false)))
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(SITEMAP_URL_LIMIT);
  return rows.map((row) => ({
    slug: row.slug,
    lastmod: toIsoOrNull(row.contentUpdatedAt) ?? toIsoOrNull(row.publishedAt),
  }));
}

async function querySitemapCategories(): Promise<SitemapCategoryEntry[]> {
  const db = getDb();
  const rows = await db
    .select({
      slug: categories.slug,
      description: categories.description,
      updatedAt: categories.updatedAt,
      publishedCount: sql<number>`count(${posts.id})`.mapWith(Number),
      latestPublishedAt: sql<unknown>`max(${posts.publishedAt})`,
      latestContentUpdatedAt: sql<unknown>`max(${posts.contentUpdatedAt})`,
    })
    .from(categories)
    .leftJoin(posts, and(eq(posts.primaryCategoryId, categories.id), publicFilter()))
    .groupBy(categories.id, categories.slug, categories.description, categories.updatedAt)
    .orderBy(asc(categories.sortOrder), asc(categories.id))
    .limit(500);

  const entries: SitemapCategoryEntry[] = [];
  for (const row of rows) {
    const decision = evaluateCategoryIndexability({
      description: row.description,
      publishedPostCount: row.publishedCount,
    });
    if (!decision.sitemap) continue;
    entries.push({
      slug: row.slug,
      lastmod: latestIsoDate(row.latestPublishedAt, row.latestContentUpdatedAt, row.updatedAt),
    });
  }
  return entries;
}

async function querySitemapAuthors(): Promise<SitemapAuthorEntry[]> {
  const db = getDb();
  const rows = await db
    .select({
      slug: profiles.slug,
      bio: profiles.bio,
      updatedAt: profiles.updatedAt,
      publishedCount: sql<number>`count(${posts.id})`.mapWith(Number),
      latestPublishedAt: sql<unknown>`max(${posts.publishedAt})`,
      latestContentUpdatedAt: sql<unknown>`max(${posts.contentUpdatedAt})`,
    })
    .from(profiles)
    .leftJoin(posts, and(eq(posts.authorId, profiles.id), publicFilter()))
    .where(inArray(profiles.role, [...AUTHOR_ROLES]))
    .groupBy(profiles.id, profiles.slug, profiles.bio, profiles.updatedAt)
    .orderBy(asc(profiles.displayName), asc(profiles.id))
    .limit(500);

  const entries: SitemapAuthorEntry[] = [];
  for (const row of rows) {
    const decision = evaluateAuthorIndexability({
      bio: row.bio,
      publishedPostCount: row.publishedCount,
    });
    if (!decision.sitemap) continue;
    entries.push({
      slug: row.slug,
      lastmod: latestIsoDate(row.latestPublishedAt, row.latestContentUpdatedAt, row.updatedAt),
    });
  }
  return entries;
}

async function queryNewsSitemapEntries(): Promise<NewsSitemapEntry[]> {
  const db = getDb();
  const rows = await db
    .select({ slug: posts.slug, title: posts.title, publishedAt: posts.publishedAt })
    .from(posts)
    .where(
      and(
        publicFilter(),
        eq(posts.noindex, false),
        inArray(posts.articleType, [...NEWS_ARTICLE_TYPES]),
        eq(posts.isEvergreen, false),
        sql`${posts.publishedAt} >= now() - (${NEWS_WINDOW_HOURS}::int * interval '1 hour')`,
      ),
    )
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(NEWS_SITEMAP_LIMIT);
  return rows.map((row) => ({
    slug: row.slug,
    title: row.title,
    publishedAt: toIsoOrNull(row.publishedAt),
  }));
}

async function queryFeedPosts(): Promise<FeedPostRecord[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      dek: posts.dek,
      excerpt: posts.excerpt,
      contentJson: posts.contentJson,
      contentText: posts.contentText,
      publishedAt: posts.publishedAt,
      contentUpdatedAt: posts.contentUpdatedAt,
      categoryName: categories.name,
      categorySlug: categories.slug,
      authorName: profiles.displayName,
    })
    .from(posts)
    .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
    .leftJoin(profiles, eq(posts.authorId, profiles.id))
    .where(publicFilter())
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(FEED_ITEM_LIMIT);

  const ids = rows.map((row) => row.id);
  const tagRows =
    ids.length > 0
      ? await db
          .select({ postId: postTags.postId, name: tags.name })
          .from(postTags)
          .innerJoin(tags, eq(postTags.tagId, tags.id))
          .where(inArray(postTags.postId, ids))
          .orderBy(asc(tags.name), asc(tags.id))
      : [];

  const tagsByPost = new Map<string, string[]>();
  for (const link of tagRows) {
    const list = tagsByPost.get(link.postId);
    if (list) list.push(link.name);
    else tagsByPost.set(link.postId, [link.name]);
  }

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    dek: row.dek,
    excerpt: row.excerpt,
    contentJson: row.contentJson,
    contentText: row.contentText,
    publishedAt: toIsoOrNull(row.publishedAt),
    contentUpdatedAt: toIsoOrNull(row.contentUpdatedAt),
    categoryName: row.categoryName,
    categorySlug: row.categorySlug,
    authorName: row.authorName ?? "",
    tags: tagsByPost.get(row.id) ?? [],
  }));
}

async function queryLlmsData(): Promise<LlmsData> {
  const db = getDb();
  const categoryRows = await db
    .select({
      slug: categories.slug,
      name: categories.name,
      description: categories.description,
    })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.id))
    .limit(100);

  const postRows = await db
    .select({
      slug: posts.slug,
      title: posts.title,
      excerpt: posts.excerpt,
      dek: posts.dek,
      publishedAt: posts.publishedAt,
      categoryName: categories.name,
    })
    .from(posts)
    .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
    .where(publicFilter())
    .orderBy(sql`${posts.editorialRank} ASC NULLS LAST`, desc(posts.publishedAt), desc(posts.id))
    .limit(LLMS_POST_LIMIT);

  return {
    categories: categoryRows,
    posts: postRows.map((row) => ({
      slug: row.slug,
      title: row.title,
      excerpt: row.excerpt,
      dek: row.dek,
      categoryName: row.categoryName,
      publishedAt: toIsoOrNull(row.publishedAt),
    })),
  };
}

const cachedSitemapPosts = unstable_cache(querySitemapPosts, ["seo-sitemap-posts-v1"], {
  revalidate: SEO_SITEMAP_REVALIDATE_SECONDS,
  tags: [...SEO_SITEMAP_CACHE_TAGS],
});
const cachedSitemapCategories = unstable_cache(
  querySitemapCategories,
  ["seo-sitemap-categories-v1"],
  { revalidate: SEO_SITEMAP_REVALIDATE_SECONDS, tags: [...SEO_SITEMAP_CACHE_TAGS] },
);
const cachedSitemapAuthors = unstable_cache(querySitemapAuthors, ["seo-sitemap-authors-v1"], {
  revalidate: SEO_SITEMAP_REVALIDATE_SECONDS,
  tags: [...SEO_SITEMAP_CACHE_TAGS],
});
const cachedNewsSitemapEntries = unstable_cache(
  queryNewsSitemapEntries,
  ["seo-sitemap-news-v1"],
  { revalidate: SEO_SITEMAP_REVALIDATE_SECONDS, tags: [...SEO_SITEMAP_CACHE_TAGS] },
);
const cachedFeedPosts = unstable_cache(queryFeedPosts, ["seo-feed-posts-v1"], {
  revalidate: SEO_FEED_REVALIDATE_SECONDS,
  tags: [...SEO_FEED_CACHE_TAGS],
});
const cachedLlmsData = unstable_cache(queryLlmsData, ["seo-llms-data-v1"], {
  revalidate: SEO_LLMS_REVALIDATE_SECONDS,
  tags: [...SEO_LLMS_CACHE_TAGS],
});

/** Bài cho `/sitemaps/posts.xml` (published public, không noindex). */
export const getSitemapPosts = cachedEmptyOnError<SitemapPostEntry[]>(
  "sitemap posts",
  () => [],
  cachedSitemapPosts,
);

/** Chuyên mục indexable cho `/sitemaps/categories.xml`. */
export const getSitemapCategories = cachedEmptyOnError<SitemapCategoryEntry[]>(
  "sitemap categories",
  () => [],
  cachedSitemapCategories,
);

/** Tác giả indexable cho `/sitemaps/authors.xml`. */
export const getSitemapAuthors = cachedEmptyOnError<SitemapAuthorEntry[]>(
  "sitemap authors",
  () => [],
  cachedSitemapAuthors,
);

/** Bài thời sự publish trong 48 giờ qua cho news sitemap. */
export const getNewsSitemapEntries = cachedEmptyOnError<NewsSitemapEntry[]>(
  "news sitemap",
  () => [],
  cachedNewsSitemapEntries,
);

/** 50 bài published public mới nhất cho `/rss.xml` + `/feed.json`. */
export const getFeedPosts = cachedEmptyOnError<FeedPostRecord[]>(
  "feed posts",
  () => [],
  cachedFeedPosts,
);

/** Dữ liệu cho `/llms.txt` (chuyên mục + bài tiêu biểu). */
export const getLlmsData = cachedEmptyOnError<LlmsData>(
  "llms data",
  () => ({ categories: [], posts: [] }),
  cachedLlmsData,
);

export interface SeoSitemapsData {
  posts: SitemapPostEntry[];
  categories: SitemapCategoryEntry[];
  authors: SitemapAuthorEntry[];
  news: NewsSitemapEntry[];
}

/** Gom 4 nguồn sitemap động (tuần tự, không `Promise.all`) cho `/sitemap.xml`. */
export async function getSeoSitemapsData(): Promise<SeoSitemapsData> {
  const posts = await getSitemapPosts();
  const categories = await getSitemapCategories();
  const authors = await getSitemapAuthors();
  const news = await getNewsSitemapEntries();
  return { posts, categories, authors, news };
}
