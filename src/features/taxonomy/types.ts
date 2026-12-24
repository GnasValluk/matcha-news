/**
 * DTO cho ba loại trang taxonomy (P2-06): chuyên mục, tag, tác giả.
 * Tách khỏi schema DB để model/view/test không phụ thuộc Drizzle.
 */
import type { IndexabilityDecision } from "@/features/seo/indexability";
import type { PaginationMeta } from "@/lib/pagination";

export type TaxonomyKind = "category" | "tag" | "author";

export interface TaxonomyMediaRecord {
  url: string;
  altText?: string | null;
  width?: number | null;
  height?: number | null;
}

/** Một dòng bài viết đã join category/author/cover — đầu vào thuần cho `model.ts`. */
export interface TaxonomyPostRecord {
  id: string;
  slug: string;
  title: string;
  dek?: string | null;
  excerpt?: string | null;
  status?: string | null;
  visibility?: string | null;
  publishedAt?: Date | string | null;
  readingMinutes?: number | null;
  categorySlug?: string | null;
  categoryName?: string | null;
  authorName?: string | null;
  coverUrl?: string | null;
  coverAlt?: string | null;
  coverCredit?: string | null;
}

export interface TaxonomyCategoryRecord {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
}

export interface TaxonomyTagRecord {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
}

export interface TaxonomyProfileRecord {
  id: string;
  slug: string;
  displayName: string;
  bio?: string | null;
  expertise?: readonly string[] | null;
  socialLinks?: Readonly<Record<string, string | undefined>> | null;
  role?: string | null;
  avatar?: TaxonomyMediaRecord | null;
}

export interface TaxonomyCategoryBase {
  category: TaxonomyCategoryRecord;
  posts: readonly TaxonomyPostRecord[];
}

export interface TaxonomyTagBase {
  tag: TaxonomyTagRecord;
  posts: readonly TaxonomyPostRecord[];
}

export interface TaxonomyAuthorBase {
  profile: TaxonomyProfileRecord;
  posts: readonly TaxonomyPostRecord[];
}

export interface TaxonomyPostImage {
  src: string;
  alt: string;
  credit?: string;
}

export interface TaxonomyPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  href: string;
  category: { name: string; href?: string };
  author?: string;
  /** ISO UTC — ArticleCard tự đổi sang giờ Việt Nam khi hiển thị. */
  publishedAt: string;
  readingMinutes: number;
  image?: TaxonomyPostImage;
}

export interface TaxonomySocialLink {
  label: string;
  href: string;
}

export interface TaxonomyAuthorAvatar {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface TaxonomyAuthorProfile {
  id: string;
  slug: string;
  name: string;
  href: string;
  bio?: string;
  expertise: string[];
  socialLinks: TaxonomySocialLink[];
  avatar?: TaxonomyAuthorAvatar;
}

export interface TaxonomyBreadcrumb {
  label: string;
  href?: string;
}

export interface TaxonomyPageBase {
  basePath: string;
  /** Canonical của trang hiện tại; trang > 1 có `?page=N`, trang 1 không có `page`. */
  canonicalPath: string;
  heading: string;
  /** Mô tả/bio hiển thị dưới h1 (rỗng nếu dữ liệu chưa có). */
  description: string;
  seoTitle: string;
  seoDescription: string;
  breadcrumbs: TaxonomyBreadcrumb[];
  posts: TaxonomyPost[];
  pagination: PaginationMeta;
  /** Tổng số bài published của toàn bộ taxonomy (không chỉ trang hiện tại). */
  publishedPostCount: number;
  indexability: IndexabilityDecision;
}

export interface CategoryPageData extends TaxonomyPageBase {
  kind: "category";
  category: {
    slug: string;
    name: string;
    description: string;
  };
}

export interface TagPageData extends TaxonomyPageBase {
  kind: "tag";
  tag: {
    slug: string;
    name: string;
    description: string;
  };
}

export interface AuthorPageData extends TaxonomyPageBase {
  kind: "author";
  author: TaxonomyAuthorProfile;
}

export type TaxonomyPageData = CategoryPageData | TagPageData | AuthorPageData;
