/**
 * Validate tham số tìm kiếm bằng Zod ở biên (P2-07): API strict (lỗi có mã),
 * trang `/tim-kiem` lenient (bỏ qua phần sai thay vì 400).
 *
 * Cursor là chuỗi mờ base64url; offset chỉ được lấy sau khi giải mã hợp lệ.
 */
import { z } from "zod";
import { clampSearchLimit, decodeSearchCursor, firstSearchParam } from "./model";
import {
  SEARCH_DEFAULT_LIMIT,
  SEARCH_MAX_CURSOR_LENGTH,
  SEARCH_MAX_LIMIT,
  SEARCH_MAX_QUERY_LENGTH,
  SEARCH_PAGE_LIMIT,
} from "./types";

const rawQuerySchema = z.string().trim().max(SEARCH_MAX_QUERY_LENGTH, "Từ khoá tối đa 100 ký tự.");

const slugSchema = z
  .string()
  .trim()
  .min(1, "Chuyên mục không hợp lệ.")
  .max(80, "Chuyên mục quá dài.")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Chuyên mục không hợp lệ.");

const limitSchema = z
  .string()
  .trim()
  .regex(/^\d{1,3}$/, "Giới hạn kết quả phải từ 1 đến 20.")
  .transform((value) => Number(value))
  .pipe(z.number().int().min(1).max(SEARCH_MAX_LIMIT, "Giới hạn kết quả phải từ 1 đến 20."));

const cursorSchema = z
  .string()
  .trim()
  .max(SEARCH_MAX_CURSOR_LENGTH, "Con trỏ trang không hợp lệ.")
  .refine((value) => decodeSearchCursor(value) !== null, "Con trỏ trang không hợp lệ.");

export type SearchErrorCode = "INVALID_QUERY" | "INVALID_CURSOR";

export interface SearchParamsError {
  code: SearchErrorCode;
  message: string;
}

export type SearchParamsResult<T> =
  { ok: true; value: T } | { ok: false; error: SearchParamsError };

export interface SearchQueryParams {
  q: string;
  category?: string;
  limit: number;
  cursor?: string;
  offset: number;
}

export interface SearchPageParams {
  q: string;
  category?: string;
  cursor?: string;
  offset: number;
  limit: number;
}

export type SearchParamSource =
  URLSearchParams | Readonly<Record<string, string | string[] | undefined>>;

function fail(code: SearchErrorCode, message: string): SearchParamsResult<never> {
  return { ok: false, error: { code, message } };
}

/** API strict: trả lỗi có mã khi q/category/limit/cursor sai định dạng. */
export function parseSearchParams(input: SearchParamSource): SearchParamsResult<SearchQueryParams> {
  const rawQ = firstSearchParam(input, "q") ?? "";
  const parsedQ = rawQuerySchema.safeParse(rawQ);
  if (!parsedQ.success) {
    return fail("INVALID_QUERY", parsedQ.error.issues[0]?.message ?? "Từ khoá không hợp lệ.");
  }

  const rawCategory = (firstSearchParam(input, "category") ?? "").trim();
  let category: string | undefined;
  if (rawCategory !== "") {
    const parsedCategory = slugSchema.safeParse(rawCategory);
    if (!parsedCategory.success) {
      return fail(
        "INVALID_QUERY",
        parsedCategory.error.issues[0]?.message ?? "Chuyên mục không hợp lệ.",
      );
    }
    category = parsedCategory.data;
  }

  const rawLimit = (firstSearchParam(input, "limit") ?? "").trim();
  let limit = SEARCH_DEFAULT_LIMIT;
  if (rawLimit !== "") {
    const parsedLimit = limitSchema.safeParse(rawLimit);
    if (!parsedLimit.success) {
      return fail(
        "INVALID_QUERY",
        parsedLimit.error.issues[0]?.message ?? "Giới hạn kết quả không hợp lệ.",
      );
    }
    limit = parsedLimit.data;
  }

  const rawCursor = (firstSearchParam(input, "cursor") ?? "").trim();
  let cursor: string | undefined;
  let offset = 0;
  if (rawCursor !== "") {
    const parsedCursor = cursorSchema.safeParse(rawCursor);
    if (!parsedCursor.success) {
      return fail("INVALID_CURSOR", "Con trỏ trang không hợp lệ.");
    }
    const decoded = decodeSearchCursor(parsedCursor.data);
    if (decoded === null) return fail("INVALID_CURSOR", "Con trỏ trang không hợp lệ.");
    cursor = parsedCursor.data;
    offset = decoded;
  }

  return {
    ok: true,
    value: {
      q: parsedQ.data,
      ...(category !== undefined ? { category } : {}),
      limit,
      ...(cursor !== undefined ? { cursor } : {}),
      offset,
    },
  };
}

/** Trang `/tim-kiem`: nới lỏng tham số sai về mặc định thay vì chặn người đọc. */
export function parseSearchPageParams(input: SearchParamSource): SearchPageParams {
  const qRaw = (firstSearchParam(input, "q") ?? "").trim();
  const q = qRaw.slice(0, SEARCH_MAX_QUERY_LENGTH);

  const categoryRaw = (firstSearchParam(input, "category") ?? "").trim();
  const parsedCategory = slugSchema.safeParse(categoryRaw);
  const category = categoryRaw !== "" && parsedCategory.success ? parsedCategory.data : undefined;

  const cursorRaw = (firstSearchParam(input, "cursor") ?? "").trim();
  const cursor = cursorRaw !== "" && decodeSearchCursor(cursorRaw) !== null ? cursorRaw : undefined;
  const offset = cursor ? (decodeSearchCursor(cursor) ?? 0) : 0;

  return {
    q,
    ...(category !== undefined ? { category } : {}),
    ...(cursor !== undefined ? { cursor } : {}),
    offset,
    limit: clampSearchLimit(SEARCH_PAGE_LIMIT),
  };
}

export interface SearchHrefInput {
  q?: string;
  category?: string;
  cursor?: string;
}

/** Link `/tim-kiem` giữ q/category/cursor; bỏ tham số rỗng để URL gọn. */
export function buildSearchHref({ q, category, cursor }: SearchHrefInput = {}): string {
  const params = new URLSearchParams();
  const trimmedQ = q?.trim();
  if (trimmedQ) params.set("q", trimmedQ);
  const trimmedCategory = category?.trim();
  if (trimmedCategory) params.set("category", trimmedCategory);
  const trimmedCursor = cursor?.trim();
  if (trimmedCursor) params.set("cursor", trimmedCursor);
  const query = params.toString();
  return query ? `/tim-kiem?${query}` : "/tim-kiem";
}
