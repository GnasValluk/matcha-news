/**
 * `/news-sitemap.xml` — alias công khai của `/sitemaps/news.xml` để khai báo
 * tường minh với công cụ (P2-10, docs/04 §2.3). Cùng nội dung, cùng cache 300s.
 */
import { getNewsSitemapEntries } from "@/features/seo/queries";
import { buildNewsSitemapXmlFromEntries } from "@/features/seo/sitemap-model";
import { getClientEnv } from "@/lib/env";
import { SEO_CONTENT_TYPES, seoResponse } from "@/lib/seo/response";

export const revalidate = 300;

export async function GET(): Promise<Response> {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  const entries = await getNewsSitemapEntries();
  return seoResponse(
    buildNewsSitemapXmlFromEntries(NEXT_PUBLIC_SITE_URL, entries),
    SEO_CONTENT_TYPES.xml,
  );
}
