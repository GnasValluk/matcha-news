/**
 * Hàm thuần cho tìm kiếm (P2-07): xếp hạng, lọc hiển thị, phân trang cursor và
 * map DTO. Không đọc DB/Next để unit test kiểm được mọi nhánh.
 *
 * - Chỉ hiển thị bài `published` + `public` + `published_at <= now`.
 * - Xếp hạng giải thích được: khớp tiêu đề (chính xác / tiền tố / cụm / fuzzy
 *   typo nhẹ), chuyên mục, trích đoạn, nội dung, `ts_rank_cd` và độ mới.
 * - Token fuzzy yêu cầu độ dài gần nhau (chênh ≤ 2) và tương đồng ≥ 0.6 để
 *   "machta" khớp "matcha" nhưng không kéo "mac" lên trước bài matcha.
 * - Cursor base64url mờ (`v1:<offset>`), chỉ chấp nhận offset hợp lệ.
 */
import { getCurrentDate, parseDateOrNull, toUtcIsoString } from "@/lib/date";
import { normalizeSearchText } from "@/lib/search/normalize";
import type { SearchResponse, SearchResultItem } from "@/lib/search/types";
import {
  SEARCH_DEFAULT_LIMIT,
  SEARCH_MAX_LIMIT,
  type SearchCandidateRecord,
  type SearchRequestInput,
} from "./types";

export const SEARCH_CURSOR_VERSION = "v1";
export const SEARCH_MAX_CURSOR_OFFSET = 10_000;

export function emptySearchResponse(): SearchResponse {
  return { items: [], nextCursor: null, total: 0 };
}

export function tokenizeSearchText(input: string): string[] {
  const normalized = normalizeSearchText(input);
  return normalized ? normalized.split(" ") : [];
}

/** Mã hoá offset thành cursor base64url; offset âm/không hữu hạn bị kẹp về 0. */
export function encodeSearchCursor(offset: number): string {
  const safe = Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0;
  return Buffer.from(`${SEARCH_CURSOR_VERSION}:${safe}`, "utf8").toString("base64url");
}

/** Giải mã cursor; trả `null` nếu sai định dạng/phiên bản hoặc offset ngoài giới hạn. */
export function decodeSearchCursor(cursor: string | null | undefined): number | null {
  if (typeof cursor !== "string" || cursor.length === 0) return null;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(cursor)) return null;
  try {
    const decoded = Buffer.from(cursor, "base64url").toString("utf8");
    const match = /^v1:(\d{1,6})$/.exec(decoded);
    if (!match) return null;
    const offset = Number(match[1]);
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > SEARCH_MAX_CURSOR_OFFSET) {
      return null;
    }
    return offset;
  } catch {
    return null;
  }
}

export function clampSearchLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return SEARCH_DEFAULT_LIMIT;
  return Math.min(SEARCH_MAX_LIMIT, Math.max(1, Math.trunc(limit)));
}

export function clampSearchOffset(offset: number | undefined): number {
  if (offset === undefined || !Number.isFinite(offset) || offset <= 0) return 0;
  return Math.min(SEARCH_MAX_CURSOR_OFFSET, Math.trunc(offset));
}

/** Khoảng cách sửa (Damerau–Levenshtein OSA) — đủ cho token tiếng Việt không dấu. */
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  if (rows === 1) return b.length;
  if (cols === 1) return a.length;
  const matrix: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i += 1) {
    const row = matrix[i];
    if (row) row[0] = i;
  }
  const firstRow = matrix[0];
  if (firstRow) {
    for (let j = 0; j < cols; j += 1) firstRow[j] = j;
  }
  for (let i = 1; i < rows; i += 1) {
    const currentRow = matrix[i];
    const previousRow = matrix[i - 1];
    if (!currentRow || !previousRow) continue;
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(
        (previousRow[j] ?? 0) + 1,
        (currentRow[j - 1] ?? 0) + 1,
        (previousRow[j - 1] ?? 0) + cost,
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1] &&
        a[i - 1] !== a[i - 2]
      ) {
        value = Math.min(value, (matrix[i - 2]?.[j - 2] ?? 0) + 1);
      }
      currentRow[j] = value;
    }
  }
  return matrix[a.length]?.[b.length] ?? 0;
}

/** Độ tương đồng một token truy vấn với một token tiêu đề (0 = không khớp). */
export function tokenSimilarity(queryToken: string, titleToken: string): number {
  if (!queryToken || !titleToken) return 0;
  if (queryToken === titleToken) return 1;
  const qLen = queryToken.length;
  const tLen = titleToken.length;

  if (qLen <= 2) {
    if (titleToken.startsWith(queryToken)) return 0.5 + 0.2 * (qLen / tLen);
    return titleToken.includes(queryToken) ? 0.35 + 0.2 * (qLen / tLen) : 0;
  }
  if (titleToken.startsWith(queryToken)) {
    return 0.72 + 0.2 * (qLen / tLen);
  }
  if (Math.abs(qLen - tLen) > 2) return 0;
  const maxLen = Math.max(qLen, tLen);
  // Token ngắn (≤ 4 ký tự) chỉ khớp chính xác/tiền tố; sửa lỗi gõ chỉ áp dụng
  // cho token đủ dài để "nghe" không bị kéo sang "nghi".
  if (maxLen < 5) return 0;
  const similarity = 1 - editDistance(queryToken, titleToken) / maxLen;
  return similarity >= 0.6 ? similarity : 0;
}

function splitNormalized(text: string | null | undefined): string[] {
  if (!text) return [];
  return text.split(" ").filter(Boolean);
}

function bestTokenScore(tokens: readonly string[], queryToken: string): number {
  let best = 0;
  for (const token of tokens) {
    const score = tokenSimilarity(queryToken, token);
    if (score > best) best = score;
    if (best >= 1) break;
  }
  return best;
}

interface CandidateScore {
  score: number;
  matched: boolean;
}

function scoreCandidate(
  row: SearchCandidateRecord,
  titleNorm: string,
  qNorm: string,
  qTokens: readonly string[],
  nowMs: number,
): CandidateScore {
  const titleTokens = splitNormalized(titleNorm);
  const categoryNorm = normalizeSearchText(row.categoryName ?? "");
  const authorNorm = normalizeSearchText(row.authorName ?? "");
  const authorTokens = splitNormalized(authorNorm);
  const leadNorm = normalizeSearchText(`${row.dek ?? ""} ${row.excerpt ?? ""}`);
  const leadTokens = splitNormalized(leadNorm);
  const contentTokens = splitNormalized(row.searchText ?? "");
  let score = 0;
  let matched = false;

  if (titleNorm === qNorm) {
    score += 100;
    matched = true;
  } else if (titleNorm.startsWith(qNorm)) {
    score += 72;
    matched = true;
  } else if (titleNorm.includes(qNorm)) {
    score += 56;
    matched = true;
  }

  let titleMatched = 0;
  for (const queryToken of qTokens) {
    const best = bestTokenScore(titleTokens, queryToken);
    if (best <= 0) continue;
    titleMatched += 1;
    matched = true;
    score += best >= 0.999 ? 18 : 26 * best;
  }
  if (qTokens.length > 0 && titleMatched === qTokens.length) score += 24;
  if (qTokens.length > 1 && titleNorm.includes(qNorm)) score += 16;

  if (categoryNorm === qNorm) {
    score += 32;
    matched = true;
  } else if (qNorm.length >= 2 && categoryNorm.includes(qNorm)) {
    score += 26;
    matched = true;
  }

  for (const queryToken of qTokens) {
    // Nội dung/trích đoạn/tác giả chỉ chấp nhận khớp token chính xác hoặc tiền tố
    // (≥ 0.72) để "machta" không kéo mọi bài có chữ "matcha" trong nội dung.
    const leadBest = bestTokenScore(leadTokens, queryToken);
    if (leadBest >= 0.72) {
      score += 5 * leadBest;
      matched = true;
    }
    const contentBest = bestTokenScore(contentTokens, queryToken);
    if (contentBest >= 0.72) {
      score += 3 * contentBest;
      matched = true;
    }
    const authorBest = bestTokenScore(authorTokens, queryToken);
    if (authorBest >= 0.72) {
      score += 6 * authorBest;
      matched = true;
    }
  }
  if (authorNorm === qNorm) {
    score += 12;
    matched = true;
  }

  const ftsRank = Number(row.ftsRank ?? 0);
  if (Number.isFinite(ftsRank) && ftsRank > 0) {
    score += Math.min(18, ftsRank * 24);
    matched = true;
  }

  const published = row.publishedAt ? parseDateOrNull(row.publishedAt) : null;
  if (published) {
    const ageDays = Math.max(0, (nowMs - published.getTime()) / 86_400_000);
    score += 4 * Math.exp(-ageDays / 180);
  }
  return { score, matched };
}

interface RankedCandidate {
  row: SearchCandidateRecord;
  published: Date;
  score: number;
}

function isVisible(row: SearchCandidateRecord, nowMs: number): Date | null {
  if (row.status !== "published" || row.visibility !== "public") return null;
  if (!row.publishedAt) return null;
  const published = parseDateOrNull(row.publishedAt);
  if (!published || published.getTime() > nowMs) return null;
  return published;
}

function toResultItem(row: SearchCandidateRecord, published: Date): SearchResultItem {
  const coverUrl = row.coverUrl?.trim() ?? "";
  const coverAlt = row.coverAlt?.trim() ?? "";
  const coverCredit = row.coverCredit?.trim() ?? "";
  const categorySlug = row.categorySlug?.trim() ?? "";
  const categoryName = row.categoryName?.trim() || categorySlug;
  const authorName = row.authorName?.trim();
  const readingMinutes = Number.isFinite(row.readingMinutes)
    ? Math.max(0, Math.trunc(row.readingMinutes ?? 0))
    : 0;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title.trim(),
    excerpt: row.dek?.trim() || row.excerpt?.trim() || "",
    href: `/bai-viet/${row.slug}`,
    category: {
      slug: categorySlug,
      name: categoryName,
      href: `/chu-de/${categorySlug}`,
    },
    ...(authorName ? { authorName } : {}),
    publishedAt: toUtcIsoString(published),
    readingMinutes,
    ...(coverUrl
      ? {
          image: {
            src: coverUrl,
            alt: coverAlt || row.title.trim(),
            ...(coverCredit ? { credit: coverCredit } : {}),
          },
        }
      : {}),
  };
}

/**
 * Lọc bài hiển thị được, xếp hạng, cắt trang theo offset/limit và tạo cursor kế.
 * `rows` là ứng viên đã qua truy vấn SQL; vẫn kiểm tra lại trạng thái tại đây.
 */
export function buildSearchResponse(
  rows: readonly SearchCandidateRecord[],
  request: SearchRequestInput,
): SearchResponse {
  const qNorm = normalizeSearchText(request.q);
  const qTokens = qNorm ? qNorm.split(" ") : [];
  if (qTokens.length === 0) return emptySearchResponse();

  const now = request.now ? (parseDateOrNull(request.now) ?? getCurrentDate()) : getCurrentDate();
  const nowMs = now.getTime();

  const ranked: RankedCandidate[] = [];
  const categoryFilter = request.category?.trim() || null;
  for (const row of rows) {
    if (categoryFilter && row.categorySlug !== categoryFilter) continue;
    const published = isVisible(row, nowMs);
    if (!published) continue;
    const titleNorm = normalizeSearchText(row.title);
    const scored = scoreCandidate(row, titleNorm, qNorm, qTokens, nowMs);
    if (!scored.matched) continue;
    ranked.push({ row, published, score: scored.score });
  }

  ranked.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 1e-9) return b.score - a.score;
    const byDate = b.published.getTime() - a.published.getTime();
    if (byDate !== 0) return byDate;
    return a.row.id.localeCompare(b.row.id);
  });

  const limit = clampSearchLimit(request.limit);
  const offset = clampSearchOffset(request.offset);
  const total = ranked.length;
  const page = ranked.slice(offset, offset + limit);
  const nextOffset = offset + page.length;
  return {
    items: page.map((entry) => toResultItem(entry.row, entry.published)),
    nextCursor: page.length > 0 && nextOffset < total ? encodeSearchCursor(nextOffset) : null,
    total,
  };
}

function asString(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return undefined;
}

export function firstSearchParam(
  input: URLSearchParams | Readonly<Record<string, string | string[] | undefined>>,
  key: string,
): string | undefined {
  if (input instanceof URLSearchParams) return input.get(key) ?? undefined;
  return asString(input[key]);
}
