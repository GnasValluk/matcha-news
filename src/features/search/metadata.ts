/**
 * Metadata trang `/tim-kiem` (P2-07): title/description theo từ khoá, canonical
 * self (bỏ cursor), OG/Twitter thương hiệu và robots:
 * - production: `noindex, follow` (utility page, theo `indexability.ts`).
 * - non-production/preview: luôn `noindex, nofollow`.
 * Không xuất JSON-LD cho trang tìm kiếm (docs/04-SEO-TRENDING.md §3.2).
 */
import type { Metadata } from "next";
import { routeIndexability } from "@/features/seo/indexability";
import { buildSearchHref } from "./params";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { SITE_NAME, SITE_SECTIONS } from "@/lib/site";

export interface SearchMetadataInput {
  q: string;
  category?: string;
  siteUrl: string;
  siteIndexable: boolean;
}

function absoluteUrl(siteUrl: string, path: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function searchCategoryName(slug?: string): string | undefined {
  if (!slug) return undefined;
  return SITE_SECTIONS.find((section) => section.slug === slug)?.name;
}

export function buildSearchMetadata({
  q,
  category,
  siteUrl,
  siteIndexable,
}: SearchMetadataInput): Metadata {
  const query = q.trim();
  const categoryName = searchCategoryName(category);
  const title = query
    ? `Tìm kiếm “${query}”${categoryName ? ` trong ${categoryName}` : ""}`
    : "Tìm kiếm bài viết";
  const description = query
    ? `Kết quả tìm kiếm cho “${query}” trên ${SITE_NAME}${categoryName ? ` trong chuyên mục ${categoryName}` : ""}. Gõ có dấu hay không dấu đều được.`
    : `Tìm bài viết, chủ đề và tác giả trên ${SITE_NAME} — gõ có dấu hay không dấu đều được.`;
  const canonicalPath = buildSearchHref({ q: query, category });
  const absolutePageUrl = absoluteUrl(siteUrl, canonicalPath);

  const decision = routeIndexability("/tim-kiem");
  const index = siteIndexable ? (decision?.index ?? false) : false;
  const follow = siteIndexable ? (decision?.follow ?? true) : false;

  const image = {
    url: BRAND_ASSETS.ogLogo,
    width: BRAND_DIMENSIONS.ogLogo.width,
    height: BRAND_DIMENSIONS.ogLogo.height,
    alt: title,
  };

  return {
    title,
    description,
    alternates: { canonical: absolutePageUrl },
    robots: { index, follow },
    openGraph: {
      type: "website",
      locale: "vi_VN",
      siteName: SITE_NAME,
      title,
      description,
      url: absolutePageUrl,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: image.url, alt: image.alt }],
    },
  };
}
