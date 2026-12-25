/**
 * Metadata cho 4 trang tĩnh biên tập (P2-09, docs/03 & docs/04 §2.2):
 * title/description, canonical self tuyệt đối, OG/Twitter dùng ảnh 1200×630,
 * robots index chỉ khi thật sự production (non-production `noindex, nofollow`).
 */
import type { Metadata } from "next";
import { getStaticPageContent, type StaticPageId } from "@/content/pages";
import { ROBOTS_INDEX, ROBOTS_NOINDEX_NOFOLLOW } from "@/features/seo/indexability";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { SITE_NAME } from "@/lib/site";

export interface StaticPageMetadataInput {
  pageId: StaticPageId;
  siteUrl: string;
  siteIndexable: boolean;
}

export function buildStaticPageMetadata({
  pageId,
  siteUrl,
  siteIndexable,
}: StaticPageMetadataInput): Metadata {
  const page = getStaticPageContent(pageId);
  const base = siteUrl.replace(/\/+$/, "");
  const pageUrl = `${base}${page.path}`;
  const image = {
    url: BRAND_ASSETS.ogLogo,
    width: BRAND_DIMENSIONS.ogLogo.width,
    height: BRAND_DIMENSIONS.ogLogo.height,
    alt: page.title,
  };

  return {
    title: page.metaTitle,
    description: page.description,
    alternates: { canonical: pageUrl },
    robots: siteIndexable ? ROBOTS_INDEX : ROBOTS_NOINDEX_NOFOLLOW,
    openGraph: {
      type: "website",
      locale: "vi_VN",
      siteName: SITE_NAME,
      title: page.metaTitle,
      description: page.description,
      url: pageUrl,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: page.metaTitle,
      description: page.description,
      images: [{ url: image.url, alt: image.alt }],
    },
  };
}
