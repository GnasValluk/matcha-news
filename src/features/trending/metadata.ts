/**
 * Metadata cho `/xu-huong` (P2-08): title/description, canonical self, OG/Twitter
 * dùng ảnh OG thương hiệu 1200×630, robots index chỉ ở production thật.
 */
import type { Metadata } from "next";
import { ROBOTS_INDEX, ROBOTS_NOINDEX_NOFOLLOW } from "@/features/seo/indexability";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { SITE_NAME } from "@/lib/site";
import { TRENDING_PAGE_DESCRIPTION, TRENDING_PAGE_PATH, TRENDING_PAGE_TITLE } from "./model";

export interface TrendingMetadataInput {
  siteUrl: string;
  siteIndexable: boolean;
}

export function buildTrendingMetadata({ siteUrl, siteIndexable }: TrendingMetadataInput): Metadata {
  const base = siteUrl.replace(/\/+$/, "");
  const pageUrl = `${base}${TRENDING_PAGE_PATH}`;
  const image = {
    url: BRAND_ASSETS.ogLogo,
    width: BRAND_DIMENSIONS.ogLogo.width,
    height: BRAND_DIMENSIONS.ogLogo.height,
    alt: TRENDING_PAGE_TITLE,
  };

  return {
    title: TRENDING_PAGE_TITLE,
    description: TRENDING_PAGE_DESCRIPTION,
    alternates: { canonical: pageUrl },
    robots: siteIndexable ? ROBOTS_INDEX : ROBOTS_NOINDEX_NOFOLLOW,
    openGraph: {
      type: "website",
      locale: "vi_VN",
      siteName: SITE_NAME,
      title: TRENDING_PAGE_TITLE,
      description: TRENDING_PAGE_DESCRIPTION,
      url: pageUrl,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: TRENDING_PAGE_TITLE,
      description: TRENDING_PAGE_DESCRIPTION,
      images: [{ url: image.url, alt: image.alt }],
    },
  };
}
