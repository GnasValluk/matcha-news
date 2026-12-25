/**
 * `/sitemaps/[name]` — 5 sitemap con (P2-10, docs/04 §2.3):
 * `pages.xml`, `posts.xml`, `categories.xml`, `authors.xml`, `news.xml`.
 * Tên khác trả 404 (allowlist). ISR 300s, tag `sitemap`/`posts`.
 */
import {
  getNewsSitemapEntries,
  getSitemapAuthors,
  getSitemapCategories,
  getSitemapPosts,
} from "@/features/seo/queries";
import {
  buildAuthorsSitemapXml,
  buildCategoriesSitemapXml,
  buildNewsSitemapXmlFromEntries,
  buildPagesSitemapXml,
  buildPostsSitemapXml,
} from "@/features/seo/sitemap-model";
import { getClientEnv } from "@/lib/env";
import { SEO_CONTENT_TYPES, seoNotFoundResponse, seoResponse } from "@/lib/seo/response";

export const revalidate = 300;
export const dynamicParams = false;

const SITEMAP_CHILD_NAMES = [
  "pages.xml",
  "posts.xml",
  "categories.xml",
  "authors.xml",
  "news.xml",
] as const;

/** 5 sitemap con cố định — prerender lúc build, ISR 300s; tên khác trả 404. */
export function generateStaticParams(): { name: string }[] {
  return SITEMAP_CHILD_NAMES.map((name) => ({ name }));
}

interface SitemapRouteContext {
  params: Promise<{ name: string }>;
}

export async function GET(
  _request: Request,
  { params }: SitemapRouteContext,
): Promise<Response> {
  const { name } = await params;
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  let xml: string;

  switch (name) {
    case "pages.xml":
      xml = buildPagesSitemapXml(NEXT_PUBLIC_SITE_URL);
      break;
    case "posts.xml":
      xml = buildPostsSitemapXml(NEXT_PUBLIC_SITE_URL, await getSitemapPosts());
      break;
    case "categories.xml":
      xml = buildCategoriesSitemapXml(NEXT_PUBLIC_SITE_URL, await getSitemapCategories());
      break;
    case "authors.xml":
      xml = buildAuthorsSitemapXml(NEXT_PUBLIC_SITE_URL, await getSitemapAuthors());
      break;
    case "news.xml":
      xml = buildNewsSitemapXmlFromEntries(NEXT_PUBLIC_SITE_URL, await getNewsSitemapEntries());
      break;
    default:
      return seoNotFoundResponse();
  }

  return seoResponse(xml, SEO_CONTENT_TYPES.xml);
}
