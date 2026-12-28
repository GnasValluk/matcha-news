/**
 * Mô hình thuần cho danh sách bài viết Studio (P3-03):
 * - đọc/chuẩn hoá URL state (`q`, `status`, `category`, `author`, `page`),
 * - dựng href giữ nguyên bộ lọc khi phân trang / xoá lọc,
 * - quyết định phạm vi truy vấn (owner vs toàn tòa soạn) tách khỏi SQL để test.
 *
 * Không import DB/Drizzle hay session để dùng được ở server view và unit test.
 */
import { can, type AuthActor } from "@/features/auth/permissions";
import { buildPagination, parsePositiveInt, type PaginationMeta } from "@/lib/pagination";
import { isValidSlug } from "@/lib/slug";
import { normalizeSearchText } from "@/lib/search/normalize";
import { buildStudioRecentPost } from "./model";
import { isPostStatus } from "./status";
import {
  STUDIO_POSTS_CREATED_PARAM,
  STUDIO_POSTS_CREATED_VALUE,
  STUDIO_POSTS_MAX_QUERY,
  STUDIO_POSTS_PAGE_SIZE,
  STUDIO_POSTS_PATH,
  type StudioPostListData,
  type StudioPostListFilters,
  type StudioPostListParams,
  type StudioRecentPostRow,
} from "./types";

const FILTER_SLUG_MAX_LENGTH = 80;
const MAX_PAGE_PARAM = 9_999;

export type RawStudioSearchParams = Readonly<
  Record<string, string | string[] | undefined>
>;

export interface StudioPostFilterCategoryRecord {
  id: string;
  slug: string;
  name: string;
}

export interface StudioPostFilterAuthorRecord {
  id: string;
  slug: string;
  name: string;
}

export interface StudioPostFilterScope {
  filters: StudioPostListFilters;
  /** Chỉ set khi người xem không có `post:edit_any` — luôn kẹp về bài của chính họ. */
  ownerId: string | null;
  categoryId: string | null;
  authorId: string | null;
  searchTokens: string[];
}

function firstParam(raw: RawStudioSearchParams | undefined, key: string): string {
  if (!raw) return "";
  const value = raw[key];
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value.find((entry): entry is string => typeof entry === "string") ?? "";
  }
  return "";
}

/** Đọc query string lenient: giá trị sai bị bỏ qua thay vì làm lỗi trang. */
export function parseStudioPostListParams(
  raw: RawStudioSearchParams | undefined,
): StudioPostListParams {
  const statusRaw = firstParam(raw, "status").trim();
  const categoryRaw = firstParam(raw, "category").trim();
  const authorRaw = firstParam(raw, "author").trim();
  const qRaw = firstParam(raw, "q").replace(/\s+/g, " ").trim();
  const pageRaw = firstParam(raw, "page").trim();
  const requestedPage = parsePositiveInt(pageRaw) ?? 1;

  return {
    status: isPostStatus(statusRaw) ? statusRaw : null,
    category: isValidSlug(categoryRaw, { maxLength: FILTER_SLUG_MAX_LENGTH }) ? categoryRaw : null,
    author: isValidSlug(authorRaw, { maxLength: FILTER_SLUG_MAX_LENGTH }) ? authorRaw : null,
    q: qRaw.slice(0, STUDIO_POSTS_MAX_QUERY).trim(),
    page: Math.min(requestedPage, MAX_PAGE_PARAM),
  };
}

/** Dựng URL danh sách với thứ tự query ổn định; trang 1 bỏ `page` cho URL gọn. */
export function buildStudioPostListHref(
  filters: Partial<StudioPostListFilters>,
  page = 1,
): string {
  const params = new URLSearchParams();
  const q = (filters.q ?? "").trim();
  if (q) params.set("q", q);
  if (filters.status) params.set("status", filters.status);
  if (filters.category) params.set("category", filters.category);
  if (filters.author) params.set("author", filters.author);
  const safePage = parsePositiveInt(page);
  if (safePage !== null && safePage > 1) params.set("page", String(safePage));
  const query = params.toString();
  return query ? `${STUDIO_POSTS_PATH}?${query}` : STUDIO_POSTS_PATH;
}

export function hasActiveStudioPostFilters(filters: StudioPostListFilters): boolean {
  return Boolean(
    filters.status || filters.category || filters.author || filters.q.trim().length > 0,
  );
}

/** Cờ thông báo sau khi tạo bản nháp (`?tao=thanh-cong`), không phải bộ lọc. */
export function isStudioPostsCreatedNotice(raw: RawStudioSearchParams | undefined): boolean {
  return firstParam(raw, STUDIO_POSTS_CREATED_PARAM).trim() === STUDIO_POSTS_CREATED_VALUE;
}

/**
 * Kết hợp URL state với danh mục thật từ DB:
 * - slug chuyên mục/tác giả không tồn tại bị bỏ để URL và select khớp nhau;
 * - cộng tác viên/tác giả không bao giờ được lọc theo tác giả người khác —
 *   phạm vi `ownerId` luôn là chính họ, bất kể `?author=` trên URL.
 */
export function resolveStudioPostScope(
  actor: AuthActor,
  params: StudioPostListFilters,
  categories: readonly StudioPostFilterCategoryRecord[],
  authors: readonly StudioPostFilterAuthorRecord[],
  canEditAny: boolean,
): StudioPostFilterScope {
  const categoryMatch = params.category
    ? (categories.find((category) => category.slug === params.category) ?? null)
    : null;
  const authorMatch =
    canEditAny && params.author
      ? (authors.find((author) => author.slug === params.author) ?? null)
      : null;
  const status = params.status;
  const q = params.q.trim();

  return {
    filters: {
      status,
      category: categoryMatch ? categoryMatch.slug : null,
      author: authorMatch ? authorMatch.slug : null,
      q,
    },
    ownerId: canEditAny ? null : actor.id,
    categoryId: categoryMatch ? categoryMatch.id : null,
    authorId: authorMatch ? authorMatch.id : null,
    searchTokens: normalizeSearchText(q).split(" ").filter(Boolean),
  };
}

export interface BuildStudioPostListDataInput {
  actor: AuthActor;
  meta: PaginationMeta;
  rows: readonly StudioRecentPostRow[];
  scope: StudioPostFilterScope;
  categories: readonly StudioPostFilterCategoryRecord[];
  authors: readonly StudioPostFilterAuthorRecord[];
}

export function buildStudioPostListData({
  actor,
  meta,
  rows,
  scope,
  categories,
  authors,
}: BuildStudioPostListDataInput): StudioPostListData {
  const canEditAny = can(actor, "post:edit_any");
  return {
    ok: true,
    items: rows.map((row) => buildStudioRecentPost(row, actor)),
    meta,
    filters: scope.filters,
    categories: categories.map((category) => ({ value: category.slug, label: category.name })),
    authors: canEditAny
      ? authors.map((author) => ({ value: author.slug, label: author.name }))
      : [],
    showAuthor: canEditAny,
    canFilterAuthor: canEditAny,
    canCreatePost: can(actor, "post:create"),
  };
}

/** Fallback khi DB lỗi: nói rõ chưa tải được, không đoán số hay bịa empty state. */
export function createFailedStudioPostListData(
  actor: AuthActor,
  params: StudioPostListParams,
): StudioPostListData {
  const canEditAny = can(actor, "post:edit_any");
  return {
    ok: false,
    items: [],
    meta: buildPagination(0, { page: params.page, pageSize: STUDIO_POSTS_PAGE_SIZE }),
    filters: {
      status: params.status,
      category: params.category,
      author: canEditAny ? params.author : null,
      q: params.q,
    },
    categories: [],
    authors: [],
    showAuthor: canEditAny,
    canFilterAuthor: canEditAny,
    canCreatePost: can(actor, "post:create"),
  };
}
