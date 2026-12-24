/**
 * DTO tìm kiếm dùng chung server ↔ client (P2-07).
 *
 * Nằm dưới `src/lib/search/` để dialog ⌘K (client) chỉ kéo theo type + hàm kiểm
 * tra nhỏ, không import module DB/cache của server. API trả đúng `SearchResponse`,
 * lỗi dùng `SearchApiErrorBody`.
 */
export interface SearchCategoryRef {
  slug: string;
  name: string;
  href: string;
}

export interface SearchImage {
  src: string;
  alt: string;
  credit?: string;
}

export interface SearchResultItem {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  href: string;
  category: SearchCategoryRef;
  authorName?: string;
  /** ISO 8601 UTC — UI đổi sang Asia/Ho_Chi_Minh khi hiển thị. */
  publishedAt: string;
  readingMinutes: number;
  image?: SearchImage;
}

export interface SearchResponse {
  items: SearchResultItem[];
  nextCursor: string | null;
  total: number;
}

export interface SearchApiErrorBody {
  error: {
    code: string;
    message: string;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === "string";
}

function isCategoryRef(value: unknown): value is SearchCategoryRef {
  return (
    isRecord(value) &&
    isNonEmptyString(value.slug) &&
    isNonEmptyString(value.name) &&
    isNonEmptyString(value.href)
  );
}

function isSearchImage(value: unknown): value is SearchImage {
  return (
    isRecord(value) &&
    isNonEmptyString(value.src) &&
    typeof value.alt === "string" &&
    isOptionalString(value.credit)
  );
}

export function isSearchResultItem(value: unknown): value is SearchResultItem {
  if (!isRecord(value)) return false;
  if (!isNonEmptyString(value.id) || !isNonEmptyString(value.slug)) return false;
  if (!isNonEmptyString(value.title) || !isNonEmptyString(value.href)) return false;
  if (typeof value.excerpt !== "string" || typeof value.publishedAt !== "string") return false;
  if (!isNonEmptyString(value.publishedAt) || Number.isNaN(Date.parse(value.publishedAt))) {
    return false;
  }
  if (typeof value.readingMinutes !== "number" || !Number.isFinite(value.readingMinutes)) {
    return false;
  }
  if (!isCategoryRef(value.category)) return false;
  if (!isOptionalString(value.authorName)) return false;
  if (value.image !== undefined && !isSearchImage(value.image)) return false;
  return true;
}

/** Kiểm tra payload API trước khi dialog tin dùng — tránh crash khi lỗi mạng/proxy. */
export function isSearchResponse(value: unknown): value is SearchResponse {
  if (!isRecord(value)) return false;
  if (!Array.isArray(value.items) || !value.items.every(isSearchResultItem)) return false;
  if (value.nextCursor !== null && typeof value.nextCursor !== "string") return false;
  if (typeof value.total !== "number" || !Number.isFinite(value.total) || value.total < 0) {
    return false;
  }
  return true;
}
