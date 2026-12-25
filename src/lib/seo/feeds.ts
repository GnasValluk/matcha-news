/**
 * Builder thuần cho RSS 2.0 và JSON Feed 1.1 (docs/04-SEO-TRENDING.md §2.3,
 * docs/03 §5.2). Hai định dạng dùng chung một danh sách `FeedEntry` đã chuẩn
 * hoá để nội dung khớp nhau:
 *
 * - RSS: `<link>` canonical tuyệt đối, `<guid isPermaLink="true">`, `<pubDate>`
 *   RFC 822/1123, `<atom:link rel="self">`, `content:encoded` (full HTML trong
 *   CDATA) + `description` (tóm tắt thuần), `dc:creator`, `category`.
 * - JSON Feed 1.1: `version: https://jsonfeed.org/version/1.1`, cùng URL, tiêu
 *   đề, tóm tắt, `content_html`, `content_text`, ngày RFC 3339 kèm +07:00.
 *
 * Entry thiếu slug/tiêu đề/ngày hợp lệ bị bỏ qua để feed luôn well-formed.
 */
import { parseDateOrNull, toSiteIsoString, type DateInput } from "@/lib/date";
import { absoluteSeoUrl, normalizeSiteOrigin } from "./url";
import { escapeXml, wrapCdata } from "./xml";

export interface FeedEntry {
  path: string;
  title: string;
  summary?: string;
  contentHtml?: string;
  contentText?: string;
  publishedAt: DateInput;
  updatedAt?: DateInput | null;
  authorName?: string;
  categoryName?: string;
  tags?: readonly string[];
}

export interface RssFeedOptions {
  siteUrl: string;
  siteName: string;
  description: string;
  feedPath?: string;
  language?: string;
}

export interface JsonFeedOptions {
  siteUrl: string;
  siteName: string;
  description: string;
  feedPath?: string;
  homePath?: string;
  language?: string;
}

export interface JsonFeedAuthor {
  name: string;
}

export interface JsonFeedItem {
  id: string;
  url: string;
  title: string;
  summary?: string;
  content_html?: string;
  content_text?: string;
  date_published: string;
  date_modified: string;
  authors?: JsonFeedAuthor[];
  tags?: string[];
}

export interface JsonFeedDocument {
  version: "https://jsonfeed.org/version/1.1";
  title: string;
  home_page_url: string;
  feed_url: string;
  description: string;
  language: string;
  items: JsonFeedItem[];
}

interface NormalizedFeedItem {
  url: string;
  title: string;
  summary: string;
  contentHtml: string;
  contentText: string;
  published: Date;
  updated: Date;
  authorName: string;
  categoryName: string;
  tags: string[];
}

function cleanInline(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function cleanBlock(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function validDate(value: DateInput | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  return parseDateOrNull(value);
}

function normalizeEntries(siteUrl: string, entries: readonly FeedEntry[]): NormalizedFeedItem[] {
  const seen = new Set<string>();
  const result: NormalizedFeedItem[] = [];
  for (const entry of entries) {
    const path = typeof entry.path === "string" ? entry.path.trim() : "";
    const title = cleanInline(entry.title);
    const published = validDate(entry.publishedAt);
    if (!path || !title || !published) continue;
    const url = absoluteSeoUrl(siteUrl, path);
    if (seen.has(url)) continue;
    seen.add(url);
    const updated = validDate(entry.updatedAt) ?? published;
    const categoryName = cleanInline(entry.categoryName);
    const tags = new Set<string>();
    if (categoryName) tags.add(categoryName);
    for (const tag of entry.tags ?? []) {
      const clean = cleanInline(tag);
      if (clean) tags.add(clean);
    }
    result.push({
      url,
      title,
      summary: cleanInline(entry.summary),
      contentHtml: cleanBlock(entry.contentHtml),
      contentText: cleanBlock(entry.contentText),
      published,
      updated,
      authorName: cleanInline(entry.authorName),
      categoryName,
      tags: [...tags],
    });
  }
  return result;
}

/** Ngày RFC 822/1123 theo GMT cho `<pubDate>`/`<lastBuildDate>` (RSS 2.0). */
export function toRfc822Date(input: DateInput): string | null {
  const date = validDate(input);
  return date ? date.toUTCString() : null;
}

export function buildRssXml({
  siteUrl,
  siteName,
  description,
  feedPath = "/rss.xml",
  language = "vi",
  entries,
}: RssFeedOptions & { entries: readonly FeedEntry[] }): string {
  const origin = normalizeSiteOrigin(siteUrl);
  const homeUrl = `${origin}/`;
  const feedUrl = absoluteSeoUrl(origin, feedPath);
  const items = normalizeEntries(origin, entries);
  const latest = items.reduce<Date | null>(
    (best, item) => (!best || item.updated.getTime() > best.getTime() ? item.updated : best),
    null,
  );

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "  <channel>",
    `    <title>${escapeXml(siteName)}</title>`,
    `    <link>${escapeXml(homeUrl)}</link>`,
    `    <description>${escapeXml(description)}</description>`,
    `    <language>${escapeXml(language)}</language>`,
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
  ];
  if (latest) lines.push(`    <lastBuildDate>${escapeXml(latest.toUTCString())}</lastBuildDate>`);

  for (const item of items) {
    lines.push("    <item>");
    lines.push(`      <title>${escapeXml(item.title)}</title>`);
    lines.push(`      <link>${escapeXml(item.url)}</link>`);
    lines.push(`      <guid isPermaLink="true">${escapeXml(item.url)}</guid>`);
    lines.push(`      <pubDate>${escapeXml(item.published.toUTCString())}</pubDate>`);
    if (item.authorName) lines.push(`      <dc:creator>${escapeXml(item.authorName)}</dc:creator>`);
    if (item.categoryName) lines.push(`      <category>${escapeXml(item.categoryName)}</category>`);
    if (item.summary) lines.push(`      <description>${escapeXml(item.summary)}</description>`);
    if (item.contentHtml) {
      lines.push(`      <content:encoded>${wrapCdata(item.contentHtml)}</content:encoded>`);
    }
    lines.push("    </item>");
  }

  lines.push("  </channel>", "</rss>");
  return `${lines.join("\n")}\n`;
}

export function buildJsonFeed({
  siteUrl,
  siteName,
  description,
  feedPath = "/feed.json",
  homePath = "/",
  language = "vi",
  entries,
}: JsonFeedOptions & { entries: readonly FeedEntry[] }): JsonFeedDocument {
  const origin = normalizeSiteOrigin(siteUrl);
  const items = normalizeEntries(origin, entries);

  return {
    version: "https://jsonfeed.org/version/1.1",
    title: siteName,
    home_page_url: absoluteSeoUrl(origin, homePath),
    feed_url: absoluteSeoUrl(origin, feedPath),
    description,
    language,
    items: items.map((item) => ({
      id: item.url,
      url: item.url,
      title: item.title,
      ...(item.summary ? { summary: item.summary } : {}),
      ...(item.contentHtml ? { content_html: item.contentHtml } : {}),
      content_text: item.contentText || item.summary || item.title,
      date_published: toSiteIsoString(item.published),
      date_modified: toSiteIsoString(item.updated),
      ...(item.authorName ? { authors: [{ name: item.authorName }] } : {}),
      ...(item.tags.length > 0 ? { tags: item.tags } : {}),
    })),
  };
}
