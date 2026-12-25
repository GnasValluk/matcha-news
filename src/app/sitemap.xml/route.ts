/**
 * `/sitemap.xml` — sitemap index trỏ 5 sitemap con (P2-10, docs/04 §2.3):
 * pages, posts, categories, authors, news. ISR 300s, tag `sitemap`/`posts`.
 */
import { getSeoSitemapsData } from "@/features/seo/queries";
import { buildSitemapIndex, latestIsoDate } from "@/features/seo/sitemap-model";
import { getClientEnv } from "@/lib/env";
import { SEO_CONTENT_TYPES, seoResponse } from "@/lib/seo/response";

export const revalidate = 300;

export async function GET(): Promise<Response> {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  const data = await getSeoSitemapsData();
  const xml = buildSitemapIndex(NEXT_PUBLIC_SITE_URL, {
    posts: latestIsoDate(...data.posts.map((entry) => entry.lastmod)),
    categories: latestIsoDate(...data.categories.map((entry) => entry.lastmod)),
    authors: latestIsoDate(...data.authors.map((entry) => entry.lastmod)),
    news: latestIsoDate(...data.news.map((entry) => entry.publishedAt)),
  });
  return seoResponse(xml, SEO_CONTENT_TYPES.xml);
}
