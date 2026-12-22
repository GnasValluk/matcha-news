import { getClientEnv, type SiteEnv } from "@/lib/env";

export const SITE_NAME = "Matcha @ News";
export const SITE_TAGLINE = "Tin tức ủ chậm. Góc nhìn chín kỹ.";
export const SITE_DESCRIPTION =
  "Matcha @ News là tạp chí số về thời cuộc, văn hoá – nghệ thuật, công nghệ, đời sống và góc nhìn — ủ chậm để tử tế, viết kỹ để đáng tin.";
export const SITE_SIGNATURE = "ủ chậm — đọc kỹ — nghĩ sâu";
export const SITE_COLOPHON = "Made with matcha & care";

export interface SiteNavItem {
  label: string;
  href: string;
}

export interface SiteSection {
  slug: string;
  name: string;
  href: string;
  description: string;
}

/** 5 trụ cột nội dung — slug khớp docs/04-SEO-TRENDING.md & bảng categories. */
export const SITE_SECTIONS: readonly SiteSection[] = [
  {
    slug: "thoi-cuoc",
    name: "Thời cuộc",
    href: "/chu-de/thoi-cuoc",
    description: "Giải thích điều đang xảy ra, bắt nhịp thời sự có trách nhiệm.",
  },
  {
    slug: "van-hoa-nghe-thuat",
    name: "Văn hoá – Nghệ thuật",
    href: "/chu-de/van-hoa-nghe-thuat",
    description: "Chiều sâu cảm xúc, thẩm mỹ và góc nhìn bản địa.",
  },
  {
    slug: "cong-nghe",
    name: "Công nghệ",
    href: "/chu-de/cong-nghe",
    description: "Công nghệ đặt trong đời sống con người, không phải thông cáo báo chí.",
  },
  {
    slug: "doi-song",
    name: "Đời sống",
    href: "/chu-de/doi-song",
    description: "Những điều nhỏ làm một ngày dễ sống hơn.",
  },
  {
    slug: "goc-nhin",
    name: "Góc nhìn",
    href: "/chu-de/goc-nhin",
    description: "Quan điểm cá nhân có luận cứ và dẫn nguồn rõ ràng.",
  },
];

/**
 * Điều hướng chính trên Masthead. "Chủ đề" tạm trỏ về mục chủ đề ở trang chủ
 * (/#chu-de) cho tới khi có trang danh mục riêng theo kế hoạch P2-06.
 */
export const SITE_NAV: readonly SiteNavItem[] = [
  { label: "Trang chủ", href: "/" },
  { label: "Xu hướng", href: "/xu-huong" },
  { label: "Chủ đề", href: "/#chu-de" },
  { label: "Bản tin", href: "/ban-tin" },
  { label: "Giới thiệu", href: "/gioi-thieu" },
];

export interface SiteFooterGroup {
  title: string;
  links: readonly SiteNavItem[];
}

/** 3 nhóm link thật sự hữu ích ở footer — không nhồi link SEO. */
export const SITE_FOOTER_GROUPS: readonly SiteFooterGroup[] = [
  {
    title: "Khám phá",
    links: [
      { label: "Trang chủ", href: "/" },
      { label: "Xu hướng", href: "/xu-huong" },
      { label: "Bản tin", href: "/ban-tin" },
    ],
  },
  {
    title: "Chuyên mục",
    links: SITE_SECTIONS.map(({ name, href }) => ({ label: name, href })),
  },
  {
    title: "Về tòa soạn",
    links: [
      { label: "Giới thiệu", href: "/gioi-thieu" },
      { label: "Nguyên tắc biên tập", href: "/nguyen-tac-bien-tap" },
      { label: "Liên hệ", href: "/lien-he" },
    ],
  },
];

export interface RobotsDirectives {
  index: boolean;
  follow: boolean;
}

/**
 * Chỉ index khi vừa là production theo cấu hình site, vừa không phải
 * Vercel Preview/Development (kể cả khi env bị đặt nhầm).
 */
export function isIndexable(siteEnv: SiteEnv, vercelEnv?: string): boolean {
  if (siteEnv !== "production") return false;
  if (vercelEnv && vercelEnv !== "production") return false;
  return true;
}

export function siteIsIndexable(): boolean {
  return isIndexable(getClientEnv().NEXT_PUBLIC_SITE_ENV, process.env.VERCEL_ENV);
}

export function getSiteRobots(indexable: boolean): RobotsDirectives {
  return indexable ? { index: true, follow: true } : { index: false, follow: false };
}

/** Preview / non-production: noindex, nofollow cho mọi trang trừ khi trang tự khai báo chặt hơn. */
export function siteRobots(): RobotsDirectives {
  return getSiteRobots(siteIsIndexable());
}
