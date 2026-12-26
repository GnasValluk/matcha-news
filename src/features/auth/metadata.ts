import type { Metadata } from "next";
import { ROBOTS_NOINDEX_NOFOLLOW } from "@/features/seo/indexability";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { SITE_NAME } from "@/lib/site";
import { LOGIN_PATH, SIGNUP_PATH } from "./paths";
import type { AuthPageKind } from "./types";

export interface AuthPageMetaContent {
  path: string;
  title: string;
  description: string;
}

export const AUTH_PAGE_META: Readonly<Record<AuthPageKind, AuthPageMetaContent>> = {
  login: {
    path: LOGIN_PATH,
    title: "Đăng nhập",
    description:
      "Đăng nhập Matcha @ News bằng mã xác nhận gửi tới email hoặc tài khoản Google để vào Studio và quản lý bài viết.",
  },
  signup: {
    path: SIGNUP_PATH,
    title: "Đăng ký tài khoản",
    description:
      "Tạo tài khoản Matcha @ News bằng email hoặc Google. Tài khoản mới bắt đầu với vai trò Độc giả; quyền cộng tác do tòa soạn duyệt.",
  },
};

export interface AuthPageMetadataInput {
  kind: AuthPageKind;
  siteUrl: string;
}

/**
 * Metadata trang đăng nhập/đăng ký: LUÔN `noindex, nofollow` ở mọi môi trường
 * (docs/04 §1.1 — khu vực tài khoản/studio không index), canonical sạch không
 * kèm query `next`/`loi`, OG/Twitter dùng ảnh 1200×630.
 */
export function buildAuthPageMetadata({ kind, siteUrl }: AuthPageMetadataInput): Metadata {
  const meta = AUTH_PAGE_META[kind];
  const base = siteUrl.replace(/\/+$/, "");
  const pageUrl = `${base}${meta.path}`;
  const image = {
    url: BRAND_ASSETS.ogLogo,
    width: BRAND_DIMENSIONS.ogLogo.width,
    height: BRAND_DIMENSIONS.ogLogo.height,
    alt: meta.title,
  };

  return {
    title: meta.title,
    description: meta.description,
    alternates: { canonical: pageUrl },
    robots: ROBOTS_NOINDEX_NOFOLLOW,
    openGraph: {
      type: "website",
      locale: "vi_VN",
      siteName: SITE_NAME,
      title: meta.title,
      description: meta.description,
      url: pageUrl,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: meta.title,
      description: meta.description,
      images: [{ url: image.url, alt: image.alt }],
    },
  };
}
