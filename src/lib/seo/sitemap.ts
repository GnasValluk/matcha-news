/**
 * Builder thuần cho sitemap XML (docs/04-SEO-TRENDING.md §2.3, docs/03 §5.2):
 * - `buildUrlSetXml`: urlset thường (`<loc>` + `<lastmod>` khi có ngày hợp lệ).
 * - `buildSitemapIndexXml`: sitemap index trỏ các sitemap con.
 * - `buildNewsSitemapXml`: Google News sitemap (`news:` namespace, publication
 *   name/ngôn ngữ `vi`, `publication_date`, `title`).
 *
 * Không lạm dụng `lastmod`: chỉ xuất khi nguồn có ngày thật; ngày định dạng W3C
 * ISO 8601 kèm offset +07:00 (`toSiteIsoString`). Mọi text đều escape XML.
 */
import { parseDateOrNull, toSiteIsoString, type DateInput } from "@/lib/date";
import { SITE_NAME } from "@/lib/site";
import { absoluteSeoUrl } from "./url";
import { escapeXml } from "./xml";

export const SITEMAP_NAMESPACE = "http://www.sitemaps.org/schemas/sitemap/0.9";
export const NEWS_SITEMAP_NAMESPACE = "http://www.google.com/schemas/sitemap-news/0.9";
export const SITEMAP_MAX_URLS = 50_000;
export const NEWS_SITEMAP_MAX_URLS = 1_000;
export const NEWS_SITEMAP_WINDOW_HOURS = 48;
export const NEWS_SITEMAP_LANGUAGE = "vi";

export interface SitemapUrlInput {
  path: string;
  lastmod?: DateInput | null;
}

export interface SitemapIndexEntryInput {
  path: string;
  lastmod?: DateInput | null;
}

export interface NewsSitemapEntryInput {
  path: string;
  title: string;
  publishedAt: DateInput;
}

export interface UrlSetInput {
  siteUrl: string;
  urls: readonly SitemapUrlInput[];
}

export interface SitemapIndexInput {
  siteUrl: string;
  sitemaps: readonly SitemapIndexEntryInput[];
}

export interface NewsSitemapInput {
  siteUrl: string;
  items: readonly NewsSitemapEntryInput[];
  siteName?: string;
  language?: string;
}

function validDate(value: DateInput | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  return parseDateOrNull(value);
}

function isoOrNull(value: DateInput | null | undefined): string | null {
  const date = validDate(value);
  return date ? toSiteIsoString(date) : null;
}

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function uniqueEntries(siteUrl: string, entries: readonly { path: string; lastmod?: DateInput | null }[]) {
  const seen = new Set<string>();
  const result: { loc: string; lastmod: string | null }[] = [];
  for (const entry of entries) {
    const path = cleanText(entry.path);
    if (!path) continue;
    const loc = absoluteSeoUrl(siteUrl, path);
    if (seen.has(loc)) continue;
    seen.add(loc);
    result.push({ loc, lastmod: isoOrNull(entry.lastmod) });
  }
  return result;
}

export function buildUrlSetXml({ siteUrl, urls }: UrlSetInput): string {
  const entries = uniqueEntries(siteUrl, urls);
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset xmlns="${SITEMAP_NAMESPACE}">`,
  ];
  for (const entry of entries) {
    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    if (entry.lastmod) lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
    lines.push("  </url>");
  }
  lines.push("</urlset>");
  return `${lines.join("\n")}\n`;
}

export function buildSitemapIndexXml({ siteUrl, sitemaps }: SitemapIndexInput): string {
  const entries = uniqueEntries(siteUrl, sitemaps);
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<sitemapindex xmlns="${SITEMAP_NAMESPACE}">`,
  ];
  for (const entry of entries) {
    lines.push("  <sitemap>");
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    if (entry.lastmod) lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
    lines.push("  </sitemap>");
  }
  lines.push("</sitemapindex>");
  return `${lines.join("\n")}\n`;
}

export function buildNewsSitemapXml({
  siteUrl,
  items,
  siteName = SITE_NAME,
  language = NEWS_SITEMAP_LANGUAGE,
}: NewsSitemapInput): string {
  const seen = new Set<string>();
  const entries: { loc: string; title: string; published: string }[] = [];
  for (const item of items) {
    const path = cleanText(item.path);
    const title = cleanText(item.title);
    const published = validDate(item.publishedAt);
    if (!path || !title || !published) continue;
    const loc = absoluteSeoUrl(siteUrl, path);
    if (seen.has(loc)) continue;
    seen.add(loc);
    entries.push({ loc, title, published: toSiteIsoString(published) });
  }

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset xmlns="${SITEMAP_NAMESPACE}" xmlns:news="${NEWS_SITEMAP_NAMESPACE}">`,
  ];
  for (const entry of entries) {
    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    lines.push("    <news:news>");
    lines.push("      <news:publication>");
    lines.push(`        <news:name>${escapeXml(siteName)}</news:name>`);
    lines.push(`        <news:language>${escapeXml(language)}</news:language>`);
    lines.push("      </news:publication>");
    lines.push(`      <news:publication_date>${escapeXml(entry.published)}</news:publication_date>`);
    lines.push(`      <news:title>${escapeXml(entry.title)}</news:title>`);
    lines.push("    </news:news>");
    lines.push("  </url>");
  }
  lines.push("</urlset>");
  return `${lines.join("\n")}\n`;
}
