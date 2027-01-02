/**
 * Chuẩn hoá URL tuyệt đối cho SEO routes (sitemap, RSS, JSON Feed, llms.txt)
 * và canonical (bài viết, Studio SEO panel).
 * Dùng chung một cách ghép origin + path để mọi URL trong feed/sitemap khớp
 * nhau và khớp canonical trên trang (docs/04-SEO-TRENDING.md §1.2, §2.2).
 */

const TRACKING_PARAM_PATTERN = /^(utm_.+|fbclid|gclid|msclkid|mc_cid|mc_eid|igshid)$/i;

export function normalizeSiteOrigin(siteUrl: string): string {
  return siteUrl.trim().replace(/\/+$/, "");
}

/** Có tham số tracking (utm_*, fbclid, gclid…) trong query string hay không. */
export function hasTrackingParams(search: string): boolean {
  const query = search.startsWith("?") ? search.slice(1) : search;
  if (!query) return false;
  const params = new URLSearchParams(query);
  for (const key of params.keys()) {
    if (TRACKING_PARAM_PATTERN.test(key)) return true;
  }
  return false;
}

function normalizePathname(pathname: string): string {
  const path = pathname || "/";
  if (path.length > 1 && path.endsWith("/")) {
    return path.replace(/\/+$/, "") || "/";
  }
  return path;
}

function cleanSearchParams(searchParams: URLSearchParams): string {
  const kept = new URLSearchParams();
  for (const [key, value] of searchParams.entries()) {
    if (!TRACKING_PARAM_PATTERN.test(key)) kept.append(key, value);
  }
  const query = kept.toString();
  return query ? `?${query}` : "";
}

/**
 * Làm sạch canonical: bỏ `utm_*`, `fbclid`, `gclid`…, bỏ hash, bỏ dấu `/` cuối
 * (trừ gốc `/`). Chấp nhận URL tuyệt đối http(s) hoặc đường dẫn nội bộ `/...`.
 * Trả `null` nếu không phải URL/đường dẫn hợp lệ (không bao giờ ném lỗi).
 */
export function normalizeCanonicalUrl(raw: string): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || /[\u0000-\u001f\u007f\s]/.test(value)) return null;

  if (value.startsWith("/")) {
    if (value.startsWith("//") || value.includes("\\")) return null;
    try {
      const url = new URL(value, "https://canonical.invalid");
      if (url.origin !== "https://canonical.invalid") return null;
      return `${normalizePathname(url.pathname)}${cleanSearchParams(url.searchParams)}`;
    } catch {
      return null;
    }
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  return `${url.origin}${normalizePathname(url.pathname)}${cleanSearchParams(url.searchParams)}`;
}

/** Canonical tuyệt đối http(s) — dùng cho `<link rel="canonical">`, OG `url`. */
export function isAbsoluteHttpUrl(raw: string): boolean {
  if (typeof raw !== "string") return false;
  const value = raw.trim();
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function absoluteSeoUrl(siteUrl: string, href: string): string {
  const value = href.trim();
  if (/^https?:\/\//i.test(value)) return normalizeCanonicalUrl(value) ?? value;
  const origin = normalizeSiteOrigin(siteUrl);
  const path = value.startsWith("/") ? value : `/${value}`;
  return normalizeCanonicalUrl(`${origin}${path}`) ?? `${origin}${path}`;
}
