/**
 * Phân trang danh sách bài viết (P2-06): chuẩn hoá `?page=`, tính offset/limit
 * và meta hiển thị. Trang 1 không kèm `page` trên URL để canonical sạch.
 */
export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 50;

export type PageParam = string | number | null | undefined;

export interface PaginationOptions {
  page?: PageParam;
  pageSize?: number | null;
}

export interface PaginationQuery {
  /** Trang hiện tại, bắt đầu từ 1. */
  page: number;
  pageSize: number;
  offset: number;
  limit: number;
}

export interface PaginationMeta extends PaginationQuery {
  totalItems: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
  /** Vị trí 1-based của bài đầu/cuối trên trang; 0 khi danh sách rỗng. */
  firstItem: number;
  lastItem: number;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

/** Số nguyên dương hợp lệ hay không; trả null cho rỗng/không phải số/≤ 0. */
export function parsePositiveInt(value: PageParam): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return null;
  return parsed;
}

/** Chuẩn hoá `?page=`: không hợp lệ → 1; vượt quá trang cuối → kẹp về trang cuối. */
export function normalizePage(value: PageParam, totalPages: number): number {
  const lastPage = Math.max(1, Math.trunc(totalPages));
  const requested = parsePositiveInt(value);
  if (requested === null) return 1;
  return Math.min(requested, lastPage);
}

/** Kích thước trang: mặc định 10, tối đa 50, không hợp lệ → mặc định. */
export function normalizePageSize(value: number | null | undefined): number {
  const parsed = parsePositiveInt(value);
  if (parsed === null) return DEFAULT_PAGE_SIZE;
  return Math.min(parsed, MAX_PAGE_SIZE);
}

/** Tính toàn bộ meta phân trang cho tổng số bài cho trước. */
export function buildPagination(
  totalItems: number,
  options: PaginationOptions = {},
): PaginationMeta {
  const total = Number.isFinite(totalItems) ? Math.max(0, Math.trunc(totalItems)) : 0;
  const pageSize = normalizePageSize(options.pageSize);
  const totalPages = total === 0 ? 1 : Math.ceil(total / pageSize);
  const page = normalizePage(options.page, totalPages);
  const offset = (page - 1) * pageSize;
  const hasPrevious = page > 1;
  const hasNext = page < totalPages;
  if (total === 0) {
    return {
      page,
      pageSize,
      offset,
      limit: pageSize,
      totalItems: total,
      totalPages,
      hasPrevious,
      hasNext,
      firstItem: 0,
      lastItem: 0,
    };
  }
  return {
    page,
    pageSize,
    offset,
    limit: pageSize,
    totalItems: total,
    totalPages,
    hasPrevious,
    hasNext,
    firstItem: offset + 1,
    lastItem: Math.min(offset + pageSize, total),
  };
}

/** Cắt mảng theo trang; không mutate mảng gốc. */
export function paginateItems<T>(
  items: readonly T[],
  options: PaginationOptions = {},
): PaginatedResult<T> {
  const meta = buildPagination(items.length, options);
  return { items: items.slice(meta.offset, meta.offset + meta.limit), meta };
}

/**
 * Dựng href cho một trang: trang 1 bỏ `page` để canonical sạch; giữ nguyên
 * query/hash khác (ví dụ bộ lọc `?sort=new`).
 */
export function buildPageHref(basePath: string, page: number): string {
  if (!Number.isInteger(page) || page < 1) {
    throw new RangeError(`Số trang không hợp lệ: ${String(page)}`);
  }
  const hashIndex = basePath.indexOf("#");
  const hash = hashIndex >= 0 ? basePath.slice(hashIndex) : "";
  const withoutHash = hashIndex >= 0 ? basePath.slice(0, hashIndex) : basePath;
  const queryIndex = withoutHash.indexOf("?");
  const pathname = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
  const query = queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : "";
  const params = new URLSearchParams(query);
  if (page <= 1) params.delete("page");
  else params.set("page", String(page));
  const serialized = params.toString();
  return `${pathname}${serialized ? `?${serialized}` : ""}${hash}`;
}
