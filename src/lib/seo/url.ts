/**
 * Chuẩn hoá URL tuyệt đối cho SEO routes (sitemap, RSS, JSON Feed, llms.txt).
 * Dùng chung một cách ghép origin + path để mọi URL trong feed/sitemap khớp
 * nhau và khớp canonical trên trang (docs/04-SEO-TRENDING.md §1.2).
 */

export function normalizeSiteOrigin(siteUrl: string): string {
  return siteUrl.trim().replace(/\/+$/, "");
}

export function absoluteSeoUrl(siteUrl: string, href: string): string {
  const value = href.trim();
  if (/^https?:\/\//i.test(value)) return value;
  const origin = normalizeSiteOrigin(siteUrl);
  const path = value.startsWith("/") ? value : `/${value}`;
  return `${origin}${path}`;
}
