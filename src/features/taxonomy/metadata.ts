/**
 * Metadata cho trang chuyên mục / tag / tác giả (P2-06):
 * title/description, canonical self (kèm `?page=` khi > 1), robots theo luật
 * index + môi trường site, Open Graph/Twitter dùng ảnh OG thương hiệu 1200×630.
 */
import type { Metadata } from "next";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { SITE_NAME } from "@/lib/site";
import { getTaxonomyRobots } from "./model";
import type { TaxonomyKind, TaxonomyPageData } from "./types";

const NOT_FOUND_TITLES: Readonly<Record<TaxonomyKind, string>> = {
  category: "Không tìm thấy chuyên mục",
  tag: "Không tìm thấy thẻ chủ đề",
  author: "Không tìm thấy tác giả",
};

export interface TaxonomyMetadataInput {
  data: TaxonomyPageData;
  siteUrl: string;
  siteIndexable: boolean;
}

function absoluteUrl(siteUrl: string, path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = siteUrl.replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function buildTaxonomyMetadata({
  data,
  siteUrl,
  siteIndexable,
}: TaxonomyMetadataInput): Metadata {
  const title = data.seoTitle;
  const description = data.seoDescription;
  const absolutePageUrl = absoluteUrl(siteUrl, data.canonicalPath);
  const robots = getTaxonomyRobots(data.indexability, siteIndexable);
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
    robots: robots.robots,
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

/** Metadata an toàn khi slug không tồn tại/DB lỗi — luôn noindex, nofollow. */
export function buildTaxonomyNotFoundMetadata(kind: TaxonomyKind): Metadata {
  return {
    title: NOT_FOUND_TITLES[kind],
    robots: { index: false, follow: false },
  };
}
