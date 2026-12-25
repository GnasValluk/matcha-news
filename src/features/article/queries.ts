/**
 * Truy vấn trang bài viết (server-only) + cache ISR (P2-05).
 *
 * - ISR fallback 300 giây; tag `posts`, `sitemap` và tag động `post:{id}` để
 *   publish/update/unpublish chỉ cần `revalidateTag("post:{id}")`.
 * - Chỉ lấy bài `published` + `public` + `published_at <= now()`.
 * - Thiếu env DB (CI build) hoặc DB lỗi → trả `null`/`[]` an toàn, chỉ log tên lỗi.
 */
import { cache } from "react";
import { and, asc, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { unstable_cache } from "next/cache";
import { getDb } from "@/db";
import { categories, media, postTags, posts, profiles, tags } from "@/db/schema";
import { buildArticlePageData } from "./model";
import type {
  ArticleMediaRecord,
  ArticlePageResult,
  ArticleRecord,
  RelatedPostRecord,
} from "./types";

export const ARTICLE_REVALIDATE_SECONDS = 300;
export const ARTICLE_BASE_CACHE_TAGS = ["posts", "sitemap"] as const;
export const RELATED_CANDIDATE_LIMIT = 12;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const coverMedia = alias(media, "article_cover_media");
const ogMedia = alias(media, "article_og_media");
const avatarMedia = alias(media, "article_avatar_media");
const currentPostTags = alias(postTags, "article_current_post_tags");
const relatedPostTags = alias(postTags, "article_related_post_tags");

/** Tag cache cho một bài cụ thể — dùng chung với tầng publish/update ở phase sau. */
export function buildArticleCacheTags(postId: string): string[] {
  return [...ARTICLE_BASE_CACHE_TAGS, `post:${postId}`];
}

export function isValidArticleSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug);
}

function publicFilter() {
  return and(
    eq(posts.status, "published"),
    eq(posts.visibility, "public"),
    sql`${posts.publishedAt} <= now()`,
  );
}

function toMedia(
  url: string | null,
  altText: string | null,
  caption: string | null,
  credit: string | null,
  width: number | null,
  height: number | null,
): ArticleMediaRecord | null {
  if (!url) return null;
  return {
    url,
    altText,
    caption,
    credit,
    width: width ?? 0,
    height: height ?? 0,
  };
}

async function queryArticleIdBySlug(slug: string): Promise<string | null> {
  const db = getDb();
  const rows = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(publicFilter(), eq(posts.slug, slug)))
    .limit(1);
  return rows[0]?.id ?? null;
}

const getCachedArticleIdBySlug = unstable_cache(queryArticleIdBySlug, ["article-id-v1"], {
  revalidate: ARTICLE_REVALIDATE_SECONDS,
  tags: [...ARTICLE_BASE_CACHE_TAGS],
});

async function queryArticleById(id: string, slug: string): Promise<ArticlePageResult> {
  const db = getDb();
  const rows = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      dek: posts.dek,
      excerpt: posts.excerpt,
      contentJson: posts.contentJson,
      toc: posts.toc,
      readingMinutes: posts.readingMinutes,
      contentVersion: posts.contentVersion,
      articleType: posts.articleType,
      status: posts.status,
      visibility: posts.visibility,
      publishedAt: posts.publishedAt,
      contentUpdatedAt: posts.contentUpdatedAt,
      noindex: posts.noindex,
      seoTitle: posts.seoTitle,
      seoDescription: posts.seoDescription,
      focusKeyword: posts.focusKeyword,
      secondaryKeywords: posts.secondaryKeywords,
      canonicalUrl: posts.canonicalUrl,
      keyTakeaways: posts.keyTakeaways,
      faq: posts.faq,
      sources: posts.sources,
      categoryId: categories.id,
      categorySlug: categories.slug,
      categoryName: categories.name,
      authorId: profiles.id,
      authorSlug: profiles.slug,
      authorName: profiles.displayName,
      authorBio: profiles.bio,
      authorExpertise: profiles.expertise,
      authorSocialLinks: profiles.socialLinks,
      avatarUrl: avatarMedia.url,
      avatarAlt: avatarMedia.altText,
      avatarCaption: avatarMedia.caption,
      avatarCredit: avatarMedia.credit,
      avatarWidth: avatarMedia.width,
      avatarHeight: avatarMedia.height,
      coverUrl: coverMedia.url,
      coverAlt: coverMedia.altText,
      coverCaption: coverMedia.caption,
      coverCredit: coverMedia.credit,
      coverWidth: coverMedia.width,
      coverHeight: coverMedia.height,
      ogUrl: ogMedia.url,
      ogAlt: ogMedia.altText,
      ogCaption: ogMedia.caption,
      ogCredit: ogMedia.credit,
      ogWidth: ogMedia.width,
      ogHeight: ogMedia.height,
    })
    .from(posts)
    .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
    .innerJoin(profiles, eq(posts.authorId, profiles.id))
    .leftJoin(
      avatarMedia,
      and(eq(profiles.avatarMediaId, avatarMedia.id), eq(avatarMedia.status, "active")),
    )
    .leftJoin(
      coverMedia,
      and(eq(posts.coverMediaId, coverMedia.id), eq(coverMedia.status, "active")),
    )
    .leftJoin(ogMedia, and(eq(posts.ogMediaId, ogMedia.id), eq(ogMedia.status, "active")))
    .where(and(publicFilter(), eq(posts.id, id), eq(posts.slug, slug)))
    .limit(1);

  const row = rows[0];
  if (!row) return { article: null, related: [], dataAvailable: true };

  // Chạy tuần tự (không `Promise.all`) để mỗi lần dựng bài chỉ chiếm một kết nối
  // từ pooler tại một thời điểm, tránh mở nhiều kết nối khi prerender song song.
  const tagRows = await db
    .select({ id: tags.id, slug: tags.slug, name: tags.name })
    .from(postTags)
    .innerJoin(tags, eq(postTags.tagId, tags.id))
    .where(eq(postTags.postId, row.id))
    .orderBy(asc(tags.name), asc(tags.id));
  const tagIds = tagRows.map((tag) => tag.id);

  const relatedRows = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      dek: posts.dek,
      excerpt: posts.excerpt,
      status: posts.status,
      visibility: posts.visibility,
      publishedAt: posts.publishedAt,
      readingMinutes: posts.readingMinutes,
      categoryId: categories.id,
      categorySlug: categories.slug,
      categoryName: categories.name,
      authorName: profiles.displayName,
      coverUrl: coverMedia.url,
      coverAlt: coverMedia.altText,
      coverCredit: coverMedia.credit,
    })
    .from(posts)
    .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
    .leftJoin(profiles, eq(posts.authorId, profiles.id))
    .leftJoin(
      coverMedia,
      and(eq(posts.coverMediaId, coverMedia.id), eq(coverMedia.status, "active")),
    )
    .where(
      and(
        publicFilter(),
        ne(posts.id, row.id),
        or(
          eq(posts.primaryCategoryId, row.categoryId),
          inArray(
            posts.id,
            db
              .select({ id: relatedPostTags.postId })
              .from(relatedPostTags)
              .innerJoin(currentPostTags, eq(currentPostTags.tagId, relatedPostTags.tagId))
              .where(eq(currentPostTags.postId, row.id)),
          ),
        ),
      ),
    )
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(RELATED_CANDIDATE_LIMIT);

  const relatedIds = relatedRows.map((item) => item.id);
  const relatedTagLinks =
    relatedIds.length > 0
      ? await db
          .select({ postId: postTags.postId, tagId: postTags.tagId })
          .from(postTags)
          .where(inArray(postTags.postId, relatedIds))
      : [];
  const tagsByPost = new Map<string, string[]>();
  for (const link of relatedTagLinks) {
    const list = tagsByPost.get(link.postId);
    if (list) list.push(link.tagId);
    else tagsByPost.set(link.postId, [link.tagId]);
  }

  const related: RelatedPostRecord[] = relatedRows.map((item) => ({
    id: item.id,
    slug: item.slug,
    title: item.title,
    dek: item.dek,
    excerpt: item.excerpt,
    status: item.status,
    visibility: item.visibility,
    publishedAt: item.publishedAt,
    readingMinutes: item.readingMinutes,
    categoryId: item.categoryId,
    categorySlug: item.categorySlug,
    categoryName: item.categoryName,
    authorName: item.authorName,
    coverUrl: item.coverUrl,
    coverAlt: item.coverAlt,
    coverCredit: item.coverCredit,
    tagIds: tagsByPost.get(item.id) ?? [],
  }));

  const record: ArticleRecord = {
    id: row.id,
    slug: row.slug,
    title: row.title,
    dek: row.dek,
    excerpt: row.excerpt,
    contentJson: row.contentJson,
    toc: row.toc,
    readingMinutes: row.readingMinutes,
    contentVersion: row.contentVersion,
    articleType: row.articleType,
    status: row.status,
    visibility: row.visibility,
    publishedAt: row.publishedAt,
    contentUpdatedAt: row.contentUpdatedAt,
    noindex: row.noindex,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    focusKeyword: row.focusKeyword,
    secondaryKeywords: row.secondaryKeywords,
    canonicalUrl: row.canonicalUrl,
    keyTakeaways: row.keyTakeaways,
    faq: row.faq,
    sources: row.sources,
    category: {
      id: row.categoryId,
      slug: row.categorySlug,
      name: row.categoryName,
    },
    author: {
      id: row.authorId,
      slug: row.authorSlug,
      displayName: row.authorName,
      bio: row.authorBio,
      expertise: row.authorExpertise,
      socialLinks: row.authorSocialLinks,
      avatar: toMedia(
        row.avatarUrl,
        row.avatarAlt,
        row.avatarCaption,
        row.avatarCredit,
        row.avatarWidth,
        row.avatarHeight,
      ),
    },
    cover: toMedia(
      row.coverUrl,
      row.coverAlt,
      row.coverCaption,
      row.coverCredit,
      row.coverWidth,
      row.coverHeight,
    ),
    og: toMedia(row.ogUrl, row.ogAlt, row.ogCaption, row.ogCredit, row.ogWidth, row.ogHeight),
    tagIds,
  };

  return buildArticlePageData({ article: record, tags: tagRows, related });
}

async function queryPublishedArticleSlugs(): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ slug: posts.slug })
    .from(posts)
    .where(publicFilter())
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(1000);
  return rows.map((row) => row.slug);
}

/**
 * Bài theo slug; `null` khi slug sai/không tồn tại hoặc DB không sẵn sàng.
 * Bọc `React.cache` để `generateMetadata` và page trong cùng request chỉ truy vấn một lần.
 */
export const getArticleBySlug = cache(async (slug: string): Promise<ArticlePageResult | null> => {
  if (!isValidArticleSlug(slug)) return null;
  try {
    const id = await getCachedArticleIdBySlug(slug);
    if (!id) return null;
    const getCachedArticle = unstable_cache(
      () => queryArticleById(id, slug),
      ["article-page-v1", id, slug],
      {
        revalidate: ARTICLE_REVALIDATE_SECONDS,
        tags: buildArticleCacheTags(id),
      },
    );
    return await getCachedArticle();
  } catch (error) {
    // Chỉ log tên lỗi — không log chuỗi kết nối hay secret.
    const code = error instanceof Error ? error.name : "unknown";
    console.error(`[article] data source unavailable (${code}); serving not found safely.`);
    return null;
  }
});

/**
 * Slug các bài đã publish cho `generateStaticParams`; lỗi DB → mảng rỗng an toàn.
 * Gọi trực tiếp (không bọc `unstable_cache`) vì `generateStaticParams` chạy ở pha
 * "Collecting page data" trước khi incremental cache sẵn sàng; chỉ chạy một lần lúc build.
 */
export async function getPublishedArticleSlugs(): Promise<string[]> {
  try {
    return await queryPublishedArticleSlugs();
  } catch (error) {
    const code = error instanceof Error ? error.name : "unknown";
    console.error(
      `[article] slug list unavailable (${code}); falling back to on-demand rendering.`,
    );
    return [];
  }
}
