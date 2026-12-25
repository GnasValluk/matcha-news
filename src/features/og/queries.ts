/**
 * Nạp dữ liệu tối thiểu cho ảnh OG động (P2-11) từ DB — server-only.
 *
 * - Bài viết: chỉ `published` + `public` + `published_at <= now()` (cùng luật trang bài).
 * - Chuyên mục: slug + tên + mô tả (mô tả dùng cho dek/version).
 * - Tác giả: chỉ role `author/editor/admin` (cùng luật trang tác giả).
 * - Chạy tuần tự (không `Promise.all`); lỗi/thiếu env → `null` an toàn, chỉ log tên lỗi.
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, posts, profiles } from "@/db/schema";
import { isValidSlug } from "@/lib/slug";
import type {
  OgArticleSubject,
  OgAuthorSubject,
  OgCategorySubject,
  OgKind,
} from "./types";

const AUTHOR_ROLES = ["author", "editor", "admin"] as const;

function logLookupFailure(kind: OgKind, error: unknown): void {
  const code = error instanceof Error ? error.name : "unknown";
  console.error(`[og] ${kind} lookup failed (${code}); serving static fallback.`);
}

async function queryOgArticle(slug: string): Promise<OgArticleSubject | null> {
  const db = getDb();
  const rows = await db
    .select({
      slug: posts.slug,
      title: posts.title,
      articleType: posts.articleType,
      categorySlug: categories.slug,
      categoryName: categories.name,
      authorName: profiles.displayName,
      publishedAt: posts.publishedAt,
      contentVersion: posts.contentVersion,
    })
    .from(posts)
    .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
    .innerJoin(profiles, eq(posts.authorId, profiles.id))
    .where(
      and(
        eq(posts.status, "published"),
        eq(posts.visibility, "public"),
        sql`${posts.publishedAt} <= now()`,
        eq(posts.slug, slug),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return {
    slug: row.slug,
    title: row.title,
    articleType: row.articleType,
    categorySlug: row.categorySlug,
    categoryName: row.categoryName,
    authorName: row.authorName,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    contentVersion: row.contentVersion,
  };
}

async function queryOgCategory(slug: string): Promise<OgCategorySubject | null> {
  const db = getDb();
  const rows = await db
    .select({
      slug: categories.slug,
      name: categories.name,
      description: categories.description,
    })
    .from(categories)
    .where(eq(categories.slug, slug))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return {
    slug: row.slug,
    name: row.name,
    description: row.description ?? "",
  };
}

async function queryOgAuthor(slug: string): Promise<OgAuthorSubject | null> {
  const db = getDb();
  const rows = await db
    .select({
      slug: profiles.slug,
      displayName: profiles.displayName,
      bio: profiles.bio,
      expertise: profiles.expertise,
    })
    .from(profiles)
    .where(and(eq(profiles.slug, slug), inArray(profiles.role, [...AUTHOR_ROLES])))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return {
    slug: row.slug,
    displayName: row.displayName,
    bio: row.bio ?? "",
    expertise: Array.isArray(row.expertise) ? row.expertise : [],
  };
}

async function loadOgSubject(kind: OgKind, slug: string): Promise<unknown> {
  if (kind === "article") return queryOgArticle(slug);
  if (kind === "category") return queryOgCategory(slug);
  return queryOgAuthor(slug);
}

/** Nạp subject cho ảnh OG; slug sai không chạm DB, lỗi DB trả `null` an toàn. */
export async function getOgSubject(
  kind: "article",
  slug: string,
): Promise<OgArticleSubject | null>;
export async function getOgSubject(
  kind: "category",
  slug: string,
): Promise<OgCategorySubject | null>;
export async function getOgSubject(kind: "author", slug: string): Promise<OgAuthorSubject | null>;
export async function getOgSubject(
  kind: OgKind,
  slug: string,
): Promise<OgArticleSubject | OgCategorySubject | OgAuthorSubject | null>;
export async function getOgSubject(
  kind: OgKind,
  slug: string,
): Promise<OgArticleSubject | OgCategorySubject | OgAuthorSubject | null> {
  if (!isValidSlug(slug)) return null;
  try {
    return (await loadOgSubject(kind, slug)) as
      | OgArticleSubject
      | OgCategorySubject
      | OgAuthorSubject
      | null;
  } catch (error) {
    logLookupFailure(kind, error);
    return null;
  }
}
