/**
 * DTO cho trang chủ (P2-04). Tách khỏi schema DB để tầng view/test không phụ
 * thuộc Drizzle; dữ liệu thật được map qua `model.ts` (hàm thuần).
 */
export interface HomeCardImage {
  src: string;
  alt: string;
  credit?: string;
}

export interface HomeCardCategory {
  name: string;
  href: string;
}

export interface HomeCardPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  href: string;
  category: HomeCardCategory;
  author?: string;
  /** ISO UTC — ArticleCard/JSON-LD tự đổi sang giờ Việt Nam khi hiển thị. */
  publishedAt: string;
  readingMinutes: number;
  image?: HomeCardImage;
  editorialReason?: string;
}

/** Một dòng bài viết đã join category/author/cover — đầu vào thuần cho `model.ts`. */
export interface HomePostRecord {
  id: string;
  slug: string;
  title: string;
  dek: string;
  excerpt: string;
  status: string;
  visibility: string;
  publishedAt: Date | string | null;
  readingMinutes: number;
  isFeatured: boolean;
  featuredRank: number | null;
  editorialRank: number | null;
  categorySlug: string;
  categoryName: string;
  authorName: string | null;
  coverUrl: string | null;
  coverAlt: string | null;
  coverCredit: string | null;
}

export interface HomeCategoryRecord {
  id: string;
  slug: string;
  name: string;
  description: string | null;
}

export type HomeTrendingRange = "24h" | "7d" | "30d";

export interface HomeTrendingState {
  /** true khi chưa đủ tín hiệu ẩn danh và đang dùng danh sách Biên tập chọn. */
  isFallback: boolean;
  updatedAt?: string;
  ranges: Record<HomeTrendingRange, HomeCardPost[]>;
}

export interface HomeTopic {
  slug: string;
  name: string;
  description: string;
  href: string;
  postCount: number;
  spot: { src: string; alt: string };
}

export interface HomePageData {
  hero: HomeCardPost | null;
  /** "Matcha chọn" — tối đa 2 thẻ note ở cột 5 hero. */
  editorialPicks: HomeCardPost[];
  /** "Bài mới" — tối đa 4 thẻ sheet, đã loại hero và note để tránh trùng. */
  latest: HomeCardPost[];
  trending: HomeTrendingState;
  topics: HomeTopic[];
  /** false khi thiếu env/DB hoặc chưa có dữ liệu — view hiển thị empty state an toàn. */
  dataAvailable: boolean;
}

export interface HomeDataInput {
  posts: readonly HomePostRecord[];
  categories: readonly HomeCategoryRecord[];
  /** Số bài published/public theo slug chuyên mục. */
  categoryCounts: Readonly<Record<string, number>>;
}

export interface HomeJsonLdItem {
  title: string;
  href: string;
}
