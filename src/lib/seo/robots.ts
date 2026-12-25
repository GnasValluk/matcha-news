/**
 * Chính sách robots.txt tập trung một chỗ (docs/04-SEO-TRENDING.md §2.3):
 *
 * - Production (indexable): cho phép nội dung công khai; chặn khu vực nội bộ
 *   `/studio`, `/api/`, `/tim-kiem`, `/dang-nhap`, `/dang-ky`, `/lab`; trỏ
 *   `Sitemap: https://<domain>/sitemap.xml`.
 * - AI crawler: cho phép bot tìm kiếm/trích dẫn có ghi nguồn (`OAI-SearchBot`,
 *   `PerplexityBot`, `Claude-SearchBot`, `Googlebot`, `Bingbot`) và chặn bot
 *   huấn luyện thuần tuý không tạo traffic (`GPTBot`, `Google-Extended`,
 *   `CCBot`, `Bytespider`). Đây là tín hiệu tự nguyện theo robots.txt, không
 *   phải tường lửa; chính sách này cũng được nêu trong Nguyên tắc biên tập.
 * - Non-production/preview: chặn toàn bộ (`Disallow: /`) và không trỏ sitemap.
 */
import type { MetadataRoute } from "next";
import { normalizeSiteOrigin } from "./url";

export const ROBOTS_DISALLOW_PATHS = [
  "/studio",
  "/studio/",
  "/api/",
  "/tim-kiem",
  "/dang-nhap",
  "/dang-ky",
  "/lab",
] as const;

export const AI_SEARCH_CRAWLER_USER_AGENTS = [
  "OAI-SearchBot",
  "PerplexityBot",
  "Claude-SearchBot",
  "Googlebot",
  "Bingbot",
] as const;

export const AI_TRAINING_CRAWLER_USER_AGENTS = [
  "GPTBot",
  "Google-Extended",
  "CCBot",
  "Bytespider",
] as const;

export interface BuildRobotsInput {
  siteUrl: string;
  indexable: boolean;
}

export function buildRobotsConfig({ siteUrl, indexable }: BuildRobotsInput): MetadataRoute.Robots {
  if (!indexable) {
    return {
      rules: { userAgent: "*", disallow: "/" },
    };
  }

  const origin = normalizeSiteOrigin(siteUrl);
  const disallow = [...ROBOTS_DISALLOW_PATHS];

  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      { userAgent: [...AI_SEARCH_CRAWLER_USER_AGENTS], allow: "/", disallow },
      { userAgent: [...AI_TRAINING_CRAWLER_USER_AGENTS], disallow: "/" },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
