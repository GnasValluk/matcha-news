import type { MetadataRoute } from "next";
import { getClientEnv } from "@/lib/env";
import { buildRobotsConfig } from "@/lib/seo/robots";
import { siteIsIndexable } from "@/lib/site-indexing";

/**
 * `/robots.txt` (P2-10): production cho phép nội dung công khai, chặn khu vực
 * nội bộ, khai báo AI crawler rõ ràng và trỏ sitemap index; non-production giữ
 * `disallow: "/"`. Xem `src/lib/seo/robots.ts`.
 */
export default function robots(): MetadataRoute.Robots {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return buildRobotsConfig({
    siteUrl: NEXT_PUBLIC_SITE_URL,
    indexable: siteIsIndexable(),
  });
}
