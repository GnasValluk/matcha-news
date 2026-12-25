/**
 * DTO cho trang bài viết (P2-05). Tách khỏi schema DB để tầng view/test không
 * phụ thuộc Drizzle; dữ liệu thật được map qua `model.ts` (hàm thuần).
 */
import type { TocEntry } from "@/lib/editor/types";

export const ARTICLE_TYPES = [
  "news",
  "explainer",
  "feature",
  "opinion",
  "radar",
  "evergreen",
] as const;

export type ArticleType = (typeof ARTICLE_TYPES)[number];

export interface ArticleMediaRecord {
  url: string;
  altText?: string | null;
  caption?: string | null;
  credit?: string | null;
  width: number;
  height: number;
}

export interface ArticleCategoryRecord {
  id: string;
  slug: string;
  name: string;
}

export interface ArticleAuthorRecord {
  id: string;
  slug: string;
  displayName: string;
  bio?: string | null;
  expertise?: readonly string[] | null;
  socialLinks?: Readonly<Record<string, string | undefined>> | null;
  avatar?: ArticleMediaRecord | null;
}

/** Một dòng bài viết đã join category/author/media — đầu vào thuần cho `model.ts`. */
export interface ArticleRecord {
  id: string;
  slug: string;
  title: string;
  dek: string;
  excerpt: string;
  contentJson?: unknown;
  contentHtml?: string | null;
  toc?: readonly TocEntry[] | null;
  /** Phiên bản nội dung (posts.content_version) — dùng cho cache OG immutable. */
  contentVersion?: number | null;
  readingMinutes: number;
  articleType: string;
  status: string;
  visibility: string;
  publishedAt?: Date | string | null;
  contentUpdatedAt?: Date | string | null;
  noindex?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  focusKeyword?: string | null;
  secondaryKeywords?: readonly string[] | null;
  canonicalUrl?: string | null;
  keyTakeaways?: readonly { text?: string | null }[] | null;
  faq?: readonly { question?: string | null; answer?: string | null }[] | null;
  sources?:
    | readonly {
        title?: string | null;
        url?: string | null;
        publisher?: string | null;
        accessed_at?: string | null;
      }[]
    | null;
  category: ArticleCategoryRecord;
  author: ArticleAuthorRecord;
  cover?: ArticleMediaRecord | null;
  og?: ArticleMediaRecord | null;
  tagIds?: readonly string[];
}

export interface ArticleTagRecord {
  id: string;
  slug: string;
  name: string;
}

/** Bài ứng viên cho khối "Bài liên quan" (đã join category/author/cover). */
export interface RelatedPostRecord {
  id: string;
  slug: string;
  title: string;
  dek: string;
  excerpt: string;
  status: string;
  visibility: string;
  publishedAt?: Date | string | null;
  readingMinutes: number;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  authorName?: string | null;
  coverUrl?: string | null;
  coverAlt?: string | null;
  coverCredit?: string | null;
  tagIds?: readonly string[];
}

export interface ArticleImage {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: string;
  credit?: string;
}

export interface ArticleAuthor {
  id: string;
  slug: string;
  name: string;
  href: string;
  bio?: string;
  expertise: string[];
  socialLinks: { label: string; href: string }[];
  avatar?: ArticleImage;
}

export interface ArticleTag {
  slug: string;
  name: string;
  href: string;
}

export interface ArticleCategory {
  slug: string;
  name: string;
  href: string;
}

export interface ArticleSource {
  title: string;
  url: string;
  publisher?: string;
  accessedAt?: string;
}

export interface ArticleFaq {
  question: string;
  answer: string;
}

export interface ArticleDetail {
  id: string;
  slug: string;
  href: string;
  title: string;
  seoTitle: string;
  seoDescription: string;
  dek: string;
  excerpt: string;
  articleType: ArticleType;
  /** ISO UTC — hiển thị/JSON-LD tự đổi sang giờ Việt Nam qua src/lib/date.ts. */
  publishedAt: string;
  updatedAt: string;
  isUpdated: boolean;
  /** Phiên bản nội dung (>= 1) — nằm trong URL OG image để cache immutable. */
  contentVersion: number;
  readingMinutes: number;
  contentHtml: string;
  /** Có đủ điều kiện bật drop cap không (đoạn mở đầu là chữ cái Unicode hợp lệ). */
  dropCap: boolean;
  toc: TocEntry[];
  category: ArticleCategory;
  tags: ArticleTag[];
  author: ArticleAuthor;
  cover?: ArticleImage;
  og?: ArticleImage;
  noindex: boolean;
  canonicalUrl: string;
  keyTakeaways: string[];
  faq: ArticleFaq[];
  sources: ArticleSource[];
  /** Tag + từ khoá phụ thật của bài, đã bỏ trùng/rỗng — dùng cho JSON-LD. */
  keywords: string[];
}

export interface ArticleRelatedPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  href: string;
  category: { name: string; href: string };
  author?: string;
  publishedAt: string;
  readingMinutes: number;
  image?: { src: string; alt: string; credit?: string };
}

export interface ArticlePageResult {
  article: ArticleDetail | null;
  related: ArticleRelatedPost[];
  dataAvailable: boolean;
}

export interface ArticleRobots {
  index: boolean;
  follow: boolean;
}

export interface ArticlePageInput {
  article: ArticleRecord;
  tags: readonly ArticleTagRecord[];
  related: readonly RelatedPostRecord[];
}
