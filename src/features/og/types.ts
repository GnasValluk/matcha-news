/**
 * DTO cho ảnh OG động (P2-11).
 * Tách khỏi Drizzle/next-og để model + metadata + route test được thuần.
 */

export const OG_ROUTE_KINDS = {
  "bai-viet": "article",
  "chu-de": "category",
  "tac-gia": "author",
} as const;

export type OgRouteKind = keyof typeof OG_ROUTE_KINDS;
export type OgKind = (typeof OG_ROUTE_KINDS)[OgRouteKind];

export const OG_ROUTE_PATHS: Readonly<Record<OgKind, OgRouteKind>> = {
  article: "bai-viet",
  category: "chu-de",
  author: "tac-gia",
};

export interface OgArticleSubject {
  slug: string;
  title: string;
  articleType: string;
  categorySlug: string;
  categoryName: string;
  authorName: string;
  publishedAt: string | null;
  contentVersion: number;
}

export interface OgCategorySubject {
  slug: string;
  name: string;
  description: string;
}

export interface OgAuthorSubject {
  slug: string;
  displayName: string;
  bio: string;
  expertise: string[];
}

export type OgSubject = OgArticleSubject | OgCategorySubject | OgAuthorSubject;

/** Mô hình thuần (không đọc file/DB) cho một tấm ảnh OG 1200×630. */
export interface OgImageModel {
  kind: OgKind;
  slug: string;
  /** Nhãn nhỏ trên cùng, ví dụ "Công nghệ · Giải thích". */
  kicker: string;
  title: string;
  /** Mô tả/bio ngắn (tối đa 2 dòng); rỗng thì không render. */
  dek?: string;
  byline: string;
  /** "22/12/2026" theo giờ Việt Nam; rỗng thì bỏ. */
  dateText?: string;
  /** Con dấu nhỏ ở góc dưới. */
  stamp: string;
  /** Đường dẫn public của watermark (spot minh hoạ hoặc mặt Matchi). */
  watermarkSrc: string;
}

export interface OgTitleLayout {
  fontSize: number;
  lineHeight: number;
  lines: string[];
  truncated: boolean;
}

export interface OgTitleFitOptions {
  maxWidth?: number;
  maxLines?: number;
}
