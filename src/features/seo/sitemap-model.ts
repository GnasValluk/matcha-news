/**
 * Dựng dữ liệu/XML sitemap thuần (P2-10, docs/04-SEO-TRENDING.md §2.3):
 * - `/sitemaps/pages.xml`: 2 route lõi `/`, `/xu-huong` (không có lastmod thật)
 *   + 4 trang tĩnh biên tập kèm `lastmod` từ `STATIC_PAGES.updatedAt`.
 * - `/sitemaps/posts.xml`: chỉ bài published public, không noindex; `lastmod` =
 *   `content_updated_at` (fallback `published_at`).
 * - `/sitemaps/categories.xml` + `/sitemaps/authors.xml`: chỉ mục đã qua
 *   `evaluateCategoryIndexability` / `evaluateAuthorIndexability`.
 * - `/sitemaps/news.xml`: bài thời sự trong 48 giờ gần nhất (lọc ở query).
 * - `/sitemap.xml`: index trỏ 5 sitemap con.
 *
 * Hàm thuần, không đọc env/DB — nhận `siteUrl` và các entry đã chuẩn hoá.
 */
import { STATIC_PAGES } from "@/content/pages";
import { parseDateOrNull } from "@/lib/date";
import { isValidSlug } from "@/lib/slug";
import {
  buildNewsSitemapXml,
  buildSitemapIndexXml,
  buildUrlSetXml,
  type NewsSitemapEntryInput,
  type SitemapUrlInput,
} from "@/lib/seo/sitemap";

export const SITEMAP_PAGES_PATH = "/sitemaps/pages.xml";
export const SITEMAP_POSTS_PATH = "/sitemaps/posts.xml";
export const SITEMAP_CATEGORIES_PATH = "/sitemaps/categories.xml";
export const SITEMAP_AUTHORS_PATH = "/sitemaps/authors.xml";
export const SITEMAP_NEWS_PATH = "/sitemaps/news.xml";

/** Hai route lõi luôn công khai (index theo môi trường qua metadata của trang). */
export const SITEMAP_CORE_PATHS = ["/", "/xu-huong"] as const;

export interface SitemapPostEntry {
  slug: string;
  lastmod: string | null;
}

export interface SitemapCategoryEntry {
  slug: string;
  lastmod: string | null;
}

export interface SitemapAuthorEntry {
  slug: string;
  lastmod: string | null;
}

export interface NewsSitemapEntry {
  slug: string;
  title: string;
  publishedAt: string | null;
}

export function toIsoOrNull(value: unknown): string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (typeof value === "string" || typeof value === "number") {
    const date = parseDateOrNull(value);
    return date ? date.toISOString() : null;
  }
  return null;
}

/** Ngày mới nhất trong các giá trị ngày hợp lệ (bỏ qua null/sai định dạng). */
export function latestIsoDate(...values: readonly unknown[]): string | null {
  let bestTime = Number.NEGATIVE_INFINITY;
  let bestIso: string | null = null;
  for (const value of values) {
    const iso = toIsoOrNull(value);
    if (!iso) continue;
    const time = Date.parse(iso);
    if (time > bestTime) {
      bestTime = time;
      bestIso = iso;
    }
  }
  return bestIso;
}

function postPath(slug: string): string | null {
  return isValidSlug(slug) ? `/bai-viet/${slug}` : null;
}

/** Danh sách URL cho `/sitemaps/pages.xml`. */
export function buildPagesSitemapUrls(): SitemapUrlInput[] {
  const urls: SitemapUrlInput[] = SITEMAP_CORE_PATHS.map((path) => ({ path }));
  for (const page of STATIC_PAGES) {
    urls.push({ path: page.path, lastmod: page.updatedAt });
  }
  return urls;
}

export function buildPagesSitemapXml(siteUrl: string): string {
  return buildUrlSetXml({ siteUrl, urls: buildPagesSitemapUrls() });
}

export function buildPostsSitemapXml(
  siteUrl: string,
  entries: readonly SitemapPostEntry[],
): string {
  const urls: SitemapUrlInput[] = [];
  for (const entry of entries) {
    const path = postPath(entry.slug);
    if (!path) continue;
    urls.push({ path, lastmod: entry.lastmod });
  }
  return buildUrlSetXml({ siteUrl, urls });
}

export function buildCategoriesSitemapXml(
  siteUrl: string,
  entries: readonly SitemapCategoryEntry[],
): string {
  const urls: SitemapUrlInput[] = [];
  for (const entry of entries) {
    if (!isValidSlug(entry.slug)) continue;
    urls.push({ path: `/chu-de/${entry.slug}`, lastmod: entry.lastmod });
  }
  return buildUrlSetXml({ siteUrl, urls });
}

export function buildAuthorsSitemapXml(
  siteUrl: string,
  entries: readonly SitemapAuthorEntry[],
): string {
  const urls: SitemapUrlInput[] = [];
  for (const entry of entries) {
    if (!isValidSlug(entry.slug)) continue;
    urls.push({ path: `/tac-gia/${entry.slug}`, lastmod: entry.lastmod });
  }
  return buildUrlSetXml({ siteUrl, urls });
}

/** Entry News sitemap: chỉ bài thời sự hợp lệ, có slug + tiêu đề + ngày publish. */
export function buildNewsSitemapEntries(
  entries: readonly NewsSitemapEntry[],
): NewsSitemapEntryInput[] {
  const result: NewsSitemapEntryInput[] = [];
  for (const entry of entries) {
    const path = postPath(entry.slug);
    const title = entry.title.trim();
    const published = toIsoOrNull(entry.publishedAt);
    if (!path || !title || !published) continue;
    result.push({ path, title, publishedAt: published });
  }
  return result;
}

export function buildNewsSitemapXmlFromEntries(
  siteUrl: string,
  entries: readonly NewsSitemapEntry[],
): string {
  return buildNewsSitemapXml({ siteUrl, items: buildNewsSitemapEntries(entries) });
}

export interface SitemapIndexLastmods {
  pages?: string | null;
  posts?: string | null;
  categories?: string | null;
  authors?: string | null;
  news?: string | null;
}

export function buildSitemapIndex(siteUrl: string, lastmods: SitemapIndexLastmods = {}): string {
  const pagesLastmod =
    lastmods.pages ?? latestIsoDate(...STATIC_PAGES.map((page) => page.updatedAt));
  return buildSitemapIndexXml({
    siteUrl,
    sitemaps: [
      { path: SITEMAP_PAGES_PATH, lastmod: pagesLastmod },
      { path: SITEMAP_POSTS_PATH, lastmod: lastmods.posts },
      { path: SITEMAP_CATEGORIES_PATH, lastmod: lastmods.categories },
      { path: SITEMAP_AUTHORS_PATH, lastmod: lastmods.authors },
      { path: SITEMAP_NEWS_PATH, lastmod: lastmods.news },
    ],
  });
}
