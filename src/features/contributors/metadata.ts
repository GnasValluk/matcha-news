/**
 * Metadata cho trang công khai `/cong-tac` (P3-08): canonical self, OG/Twitter
 * ảnh tĩnh 1200×630, robots index chỉ khi production thật (`siteIsIndexable`).
 */
import type { Metadata } from "next";
import { ROBOTS_INDEX, ROBOTS_NOINDEX_NOFOLLOW } from "@/features/seo/indexability";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { SITE_NAME } from "@/lib/site";
import { CONTRIBUTOR_PUBLIC_PATH } from "./types";

export const CONTRIBUTOR_PAGE_TITLE = "Gửi bài cho Matcha @ News";
export const CONTRIBUTOR_PAGE_DESCRIPTION =
  "Quy trình gửi bài cho Matcha @ News: đăng ký tài khoản, gửi đơn cộng tác ngắn, chờ biên tập duyệt rồi viết bản nháp trong Studio.";

export interface ContributorPageMetadataInput {
  siteUrl: string;
  siteIndexable: boolean;
}

export function buildContributorPageMetadata({
  siteUrl,
  siteIndexable,
}: ContributorPageMetadataInput): Metadata {
  const base = siteUrl.replace(/\/+$/, "");
  const pageUrl = `${base}${CONTRIBUTOR_PUBLIC_PATH}`;
  const title = `${CONTRIBUTOR_PAGE_TITLE} | ${SITE_NAME}`;
  const image = {
    url: BRAND_ASSETS.ogLogo,
    width: BRAND_DIMENSIONS.ogLogo.width,
    height: BRAND_DIMENSIONS.ogLogo.height,
    alt: CONTRIBUTOR_PAGE_TITLE,
  };
  return {
    title,
    description: CONTRIBUTOR_PAGE_DESCRIPTION,
    alternates: { canonical: pageUrl },
    robots: siteIndexable ? ROBOTS_INDEX : ROBOTS_NOINDEX_NOFOLLOW,
    openGraph: {
      type: "website",
      locale: "vi_VN",
      siteName: SITE_NAME,
      title,
      description: CONTRIBUTOR_PAGE_DESCRIPTION,
      url: pageUrl,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: CONTRIBUTOR_PAGE_DESCRIPTION,
      images: [{ url: image.url, alt: image.alt }],
    },
  };
}
