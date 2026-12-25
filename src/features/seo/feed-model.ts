/**
 * Dựng RSS 2.0 + JSON Feed 1.1 từ cùng một danh sách bài (P2-10,
 * docs/04-SEO-TRENDING.md §2.3, docs/03 §5.2). Full content được render lại
 * từ `contentJson` qua allowlist renderer (`validateTiptapDoc` → `renderTiptapDoc`)
 * — không tin chuỗi HTML lưu sẵn, không có đường nào để HTML lạ đi vào feed.
 *
 * `/rss.xml` và `/feed.json` cùng lấy 50 bài published public mới nhất.
 */
import { parseDateOrNull } from "@/lib/date";
import { renderTiptapDoc } from "@/lib/editor/render";
import { validateTiptapDoc } from "@/lib/editor/schema";
import { buildJsonFeed, buildRssXml, type FeedEntry, type JsonFeedDocument } from "@/lib/seo/feeds";
import { isValidSlug } from "@/lib/slug";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export interface FeedPostRecord {
  id: string;
  slug: string;
  title: string;
  dek: string;
  excerpt: string;
  contentJson: unknown;
  contentText: string;
  publishedAt: string | null;
  contentUpdatedAt: string | null;
  categoryName: string;
  categorySlug: string;
  authorName: string;
  tags: readonly string[];
}

function optionalDate(value: string | null | undefined): Date | null {
  return value ? parseDateOrNull(value) : null;
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Chỉ render HTML khi Tiptap doc hợp lệ theo allowlist; còn lại trả chuỗi rỗng. */
export function renderFeedContentHtml(contentJson: unknown): string {
  if (!contentJson || typeof contentJson !== "object") return "";
  const validation = validateTiptapDoc(contentJson);
  if (!validation.ok) return "";
  return renderTiptapDoc(validation.doc).html;
}

export function toFeedEntries(posts: readonly FeedPostRecord[]): FeedEntry[] {
  const entries: FeedEntry[] = [];
  for (const post of posts) {
    if (!isValidSlug(post.slug)) continue;
    const title = clean(post.title);
    const publishedAt = optionalDate(post.publishedAt);
    if (!title || !publishedAt) continue;

    const summary = clean(post.excerpt) || clean(post.dek);
    const contentHtml = renderFeedContentHtml(post.contentJson);
    const contentText = clean(post.contentText);
    const updatedAt = optionalDate(post.contentUpdatedAt) ?? publishedAt;

    entries.push({
      path: `/bai-viet/${post.slug}`,
      title,
      summary,
      ...(contentHtml ? { contentHtml } : {}),
      ...(contentText ? { contentText } : {}),
      publishedAt,
      updatedAt,
      authorName: clean(post.authorName),
      categoryName: clean(post.categoryName),
      tags: post.tags,
    });
  }
  return entries;
}

export function buildSiteRssXml(siteUrl: string, posts: readonly FeedPostRecord[]): string {
  return buildRssXml({
    siteUrl,
    siteName: SITE_NAME,
    description: SITE_DESCRIPTION,
    feedPath: "/rss.xml",
    language: "vi",
    entries: toFeedEntries(posts),
  });
}

export function buildSiteJsonFeed(
  siteUrl: string,
  posts: readonly FeedPostRecord[],
): JsonFeedDocument {
  return buildJsonFeed({
    siteUrl,
    siteName: SITE_NAME,
    description: SITE_DESCRIPTION,
    feedPath: "/feed.json",
    language: "vi",
    entries: toFeedEntries(posts),
  });
}
