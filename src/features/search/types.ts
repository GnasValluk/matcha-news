/**
 * DTO nội bộ cho tính năng tìm kiếm (P2-07): dòng DB đã join và request đã chuẩn
 * hoá. Tách khỏi schema Drizzle để model/view/test không phụ thuộc DB.
 */
import type { SearchResponse } from "@/lib/search/types";

export type { SearchResponse, SearchResultItem } from "@/lib/search/types";

export const SEARCH_DEFAULT_LIMIT = 10;
export const SEARCH_MAX_LIMIT = 20;
export const SEARCH_PAGE_LIMIT = 20;
export const SEARCH_MAX_QUERY_LENGTH = 100;
export const SEARCH_MAX_CURSOR_LENGTH = 64;
export const SEARCH_MAX_CANDIDATES = 500;

/** Một dòng bài viết đã join category/author/cover — đầu vào thuần cho `model.ts`. */
export interface SearchCandidateRecord {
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
  /** Nội dung đã chuẩn hoá không dấu (`posts.search_text`). */
  searchText?: string | null;
  titleNorm?: string | null;
  /** Điểm `ts_rank_cd` thô từ Postgres (numeric trả về chuỗi). */
  ftsRank?: number | string | null;
}

export interface SearchRequestInput {
  q: string;
  category?: string | null;
  limit?: number;
  offset?: number;
  now?: Date | string;
}

export interface SearchTrendingSuggestion {
  title: string;
  href: string;
  hint?: string;
}

export interface SearchPageData {
  query: string;
  category: string;
  categoryName?: string;
  result: SearchResponse;
  hasSearched: boolean;
  cursor?: string;
}
