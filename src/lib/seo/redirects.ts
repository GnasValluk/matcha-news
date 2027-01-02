/**
 * Tra redirect 301/308 cho đường dẫn bài viết cũ từ bảng `seo_redirects` (P3-06).
 *
 * - Chạy trong `src/proxy.ts` (Node runtime) nên dùng REST Supabase với
 *   service role key qua `getSupabaseServiceEnv()` (bảng `seo_redirects` chỉ
 *   có RLS cho service role, không mở cho anon). Thiếu env/khoá hoặc lỗi mạng
 *   → trả `null` để trang công khai vẫn chạy bình thường, không chặn.
 * - Có cache trong bộ nhớ tiến trình (TTL ngắn, giới hạn kích thước) để trang
 *   bài không phải gọi mạng mỗi lượt xem.
 * - Chỉ nhận đích nội bộ `/...` an toàn, không vòng lặp; đi tối đa 3 bước để gộp
 *   chuỗi redirect cũ nếu có.
 */

import { getSupabaseServiceEnv } from "@/lib/env";

export const SEO_REDIRECT_LOOKUP_TIMEOUT_MS = 1500;
export const SEO_REDIRECT_CACHE_TTL_MS = 60_000;
export const SEO_REDIRECT_NEGATIVE_TTL_MS = 15_000;
export const SEO_REDIRECT_CACHE_MAX_ENTRIES = 500;
export const SEO_REDIRECT_MAX_HOPS = 3;

export type SeoRedirectStatus = 301 | 308;

export interface ResolvedSeoRedirect {
  toPath: string;
  statusCode: SeoRedirectStatus;
}

interface RedirectRow {
  toPath: string;
  statusCode: SeoRedirectStatus;
}

interface CacheEntry {
  row: RedirectRow | null;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();

/** Xoá cache redirect (dùng cho test hoặc khi cần làm mới ngay). */
export function clearSeoRedirectCache(): void {
  cache.clear();
}

const ARTICLE_PATH_PATTERN = /^\/bai-viet\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

/** Trả slug nếu đường dẫn đúng dạng bài viết một cấp (`/bai-viet/{slug}`). */
export function extractArticleSlugFromPath(pathname: string): string | null {
  if (typeof pathname !== "string") return null;
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const match = ARTICLE_PATH_PATTERN.exec(normalized);
  if (!match) return null;
  return match[1] ?? null;
}

/** Đích redirect phải là đường dẫn nội bộ `/...`, không phải protocol-relative hay chứa ký tự điều khiển. */
export function isSafeInternalRedirectPath(value: string): boolean {
  if (typeof value !== "string") return false;
  const target = value.trim();
  if (!target || target !== value) return false;
  if (!target.startsWith("/") || target.startsWith("//")) return false;
  if (target.includes("\\")) return false;
  if (/[\u0000-\u001f\u007f\s]/.test(target)) return false;
  return true;
}

function normalizePathOnly(value: string): string {
  const queryIndex = value.search(/[?#]/);
  const path = queryIndex === -1 ? value : value.slice(0, queryIndex);
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

function getCachedRow(pathname: string, now: number): CacheEntry | undefined {
  const entry = cache.get(pathname);
  if (!entry) return undefined;
  if (entry.expiresAt <= now) {
    cache.delete(pathname);
    return undefined;
  }
  // Làm mới thứ tự để giới hạn kích thước theo kiểu LRU đơn giản.
  cache.delete(pathname);
  cache.set(pathname, entry);
  return entry;
}

function setCachedRow(pathname: string, row: RedirectRow | null, now: number): void {
  if (cache.size >= SEO_REDIRECT_CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (typeof oldest === "string") cache.delete(oldest);
  }
  const ttl = row ? SEO_REDIRECT_CACHE_TTL_MS : SEO_REDIRECT_NEGATIVE_TTL_MS;
  cache.set(pathname, { row, expiresAt: now + ttl });
}

function parseRedirectRow(payload: unknown): RedirectRow | null {
  if (!Array.isArray(payload) || payload.length === 0) return null;
  const first: unknown = payload[0];
  if (!first || typeof first !== "object") return null;
  const record = first as { to_path?: unknown; status_code?: unknown };
  const toPath = typeof record.to_path === "string" ? record.to_path.trim() : "";
  const statusCode = record.status_code === "308" ? 308 : record.status_code === "301" ? 301 : null;
  if (!statusCode || !isSafeInternalRedirectPath(toPath)) return null;
  return { toPath, statusCode };
}

async function fetchRedirectRow(pathname: string): Promise<RedirectRow | null> {
  const env = getSupabaseServiceEnv();
  if (!env) return null;

  let endpoint: URL;
  try {
    endpoint = new URL(`${env.url}/rest/v1/seo_redirects`);
  } catch {
    return null;
  }
  endpoint.searchParams.set("select", "to_path,status_code");
  endpoint.searchParams.set("from_path", `eq.${pathname}`);
  endpoint.searchParams.set("limit", "1");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEO_REDIRECT_LOOKUP_TIMEOUT_MS);
  try {
    const response = await fetch(endpoint.toString(), {
      method: "GET",
      headers: {
        apikey: env.serviceRoleKey,
        Authorization: `Bearer ${env.serviceRoleKey}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return parseRedirectRow((await response.json()) as unknown);
  } catch (error) {
    // Chỉ log tên lỗi — không log endpoint/khoá.
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`seo.redirect_lookup_failed (${name})`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function lookupRedirectRow(pathname: string, now: () => number): Promise<RedirectRow | null> {
  const timestamp = now();
  const cached = getCachedRow(pathname, timestamp);
  if (cached) return cached.row;
  const row = await fetchRedirectRow(pathname);
  setCachedRow(pathname, row, now());
  return row;
}

/**
 * Tìm redirect cho `/bai-viet/{slug}` cũ. Trả `null` nếu không có, đích không an
 * toàn, vòng lặp, hoặc thiếu cấu hình — caller tiếp tục xử lý trang bình thường.
 */
export async function resolveSeoRedirect(
  pathname: string,
  now: () => number = Date.now,
): Promise<ResolvedSeoRedirect | null> {
  if (!extractArticleSlugFromPath(pathname)) return null;
  let currentPath = normalizePathOnly(pathname);
  const visited = new Set<string>([currentPath]);
  let lastResult: ResolvedSeoRedirect | null = null;

  for (let hop = 0; hop < SEO_REDIRECT_MAX_HOPS; hop += 1) {
    const row = await lookupRedirectRow(currentPath, now);
    if (!row) return hop === 0 ? null : lastResult;
    const targetPath = normalizePathOnly(row.toPath);
    // Vòng lặp (kể cả tự trỏ về mình): bỏ redirect để proxy đi tiếp bình thường (404),
    // không đẩy trình duyệt vào vòng lặp 301.
    if (visited.has(targetPath)) return null;
    lastResult = { toPath: row.toPath, statusCode: row.statusCode };
    if (!extractArticleSlugFromPath(targetPath)) return lastResult;
    visited.add(targetPath);
    currentPath = targetPath;
  }
  return lastResult;
}
