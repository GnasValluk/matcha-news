/**
 * DTO & hợp đồng dữ liệu Trending (P2-08) — tách khỏi Drizzle/Next cache để
 * model thuần và view test được không cần DB. P4-02/P4-03 sẽ đổ dữ liệu vào
 * `TrendingSnapshotSet` khớp bảng `trending_snapshots` (docs/03 §6.4).
 */
import type { RankDelta } from "@/components/editorial/article-card";
import type { TrendingWindow } from "./score";

/** Một dòng bài viết đã join category/author — đầu vào thuần cho `model.ts`. */
export interface TrendingPostRecord {
  id: string;
  slug: string;
  title: string;
  dek: string;
  excerpt: string;
  status: string;
  visibility: string;
  publishedAt: Date | string | null;
  readingMinutes: number;
  editorialRank: number | null;
  isTrendEligible: boolean;
  categorySlug: string;
  categoryName: string;
  authorName: string | null;
}

/**
 * Một dòng snapshot của một khung giờ (khớp cột `trending_snapshots` P4):
 * `views` là số lượt đọc duy nhất trong cửa sổ; `rank` là thứ hạng đã chốt.
 */
export interface TrendingSnapshotRow {
  window: TrendingWindow;
  computedAt: Date | string;
  postId: string;
  rank: number;
  score?: number | null;
  views: number;
  completionRate?: number | null;
  shares?: number | null;
}

/** Nguồn snapshot P4 cung cấp: batch mới nhất + batch trước đó (tuỳ chọn). */
export interface TrendingSnapshotSet {
  current: readonly TrendingSnapshotRow[];
  previous?: readonly TrendingSnapshotRow[];
}

export interface TrendingCard {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  href: string;
  category: { name: string; href: string };
  author?: string;
  /** ISO UTC — ArticleCard/JSON-LD tự đổi sang giờ Việt Nam khi hiển thị. */
  publishedAt: string;
  readingMinutes: number;
}

export interface TrendingRankedCard extends TrendingCard {
  rank: number;
  delta?: RankDelta;
  /** Điểm thuật toán của snapshot (chỉ có khi đang xếp hạng thật). */
  score?: number;
  /** Lượt đọc duy nhất trong cửa sổ (chỉ có khi đang xếp hạng thật). */
  views?: number;
}

export interface TrendingRangeData {
  /** true khi đang dùng danh sách biên tập thay cho bảng xếp hạng tự động. */
  isFallback: boolean;
  /** ISO UTC của snapshot mới nhất — chỉ có khi khung đang xếp hạng thật. */
  updatedAt?: string;
  items: TrendingRankedCard[];
}

export interface TrendingEditorialPick {
  id: string;
  title: string;
  href: string;
  reason: string;
  category: string;
  categoryHref: string;
}

export interface TrendingPageData {
  ranges: Record<TrendingWindow, TrendingRangeData>;
  /** Chỉ tách riêng khi có ít nhất một khung xếp hạng thật; chế độ fallback dùng chính danh sách biên tập làm bảng. */
  editorialPicks: TrendingEditorialPick[];
  /** true khi có ít nhất một khung đang dùng snapshot thật (không phải fallback). */
  hasLiveRanking: boolean;
  /** false khi thiếu env/DB — view vẫn dựng khung + empty state an toàn. */
  dataAvailable: boolean;
}

export interface TrendingDataInput {
  posts: readonly TrendingPostRecord[];
  snapshots?: TrendingSnapshotSet;
}

export interface TrendingModelOptions {
  now?: Date | string;
  limit?: number;
}
