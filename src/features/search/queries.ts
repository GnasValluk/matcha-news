/**
 * Truy vấn tìm kiếm phía server (P2-07) — Drizzle + `unstable_cache` 60 giây.
 *
 * - Ứng viên lấy bằng Postgres FTS trên tài liệu đã chuẩn hoá không dấu
 *   (`to_tsvector('simple', normDoc) @@ to_tsquery('simple', 'token:* & ...')`),
 *   `LIKE` trên tiêu đề chuẩn hoá (hữu ích cho từ khoá 1–2 ký tự) và
 *   `extensions.word_similarity` (pg_trgm) cho lỗi gõ nhẹ ở tiêu đề.
 * - Xếp hạng/loại bài không công khai/phân trang thực hiện thuần ở `model.ts`.
 * - Chỉ lấy `published` + `public` + `published_at <= now()`;
 *   thiếu env/DB hoặc lỗi → trả rỗng an toàn, chỉ log tên lỗi.
 * - Query chạy tuần tự trên một kết nối (tránh pipeline của pooler).
 */
import { and, desc, eq, or, sql, type SQL, type SQLWrapper } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { getDb } from "@/db";
import { categories, media, posts, profiles } from "@/db/schema";
import { getCurrentDate } from "@/lib/date";
import { normalizeSearchText } from "@/lib/search/normalize";
import type { SearchResponse } from "@/lib/search/types";
import {
  buildSearchResponse,
  clampSearchLimit,
  clampSearchOffset,
  emptySearchResponse,
} from "./model";
import {
  SEARCH_DEFAULT_LIMIT,
  SEARCH_MAX_CANDIDATES,
  type SearchCandidateRecord,
  type SearchTrendingSuggestion,
} from "./types";

export const SEARCH_REVALIDATE_SECONDS = 60;
export const SEARCH_CACHE_TAGS = ["posts"] as const;
export const SEARCH_TRENDING_REVALIDATE_SECONDS = 300;

/**
 * Chuẩn hoá tiếng Việt trong SQL, khớp `normalizeSearchText` trong TS:
 * lowercase → NFD bỏ dấu → đ→d → ký tự khác thành khoảng trắng → trim.
 */
function normalizedSql(column: SQLWrapper): SQL {
  return sql`btrim(regexp_replace(translate(regexp_replace(normalize(lower(coalesce(${column}, '')), NFD), '[\\u0300-\\u036f]', '', 'g'), 'đĐ', 'dd'), '[^a-z0-9]+', ' ', 'g'))`;
}

function publicFilter(): SQL {
  return and(
    eq(posts.status, "published"),
    eq(posts.visibility, "public"),
    sql`${posts.publishedAt} <= now()`,
  ) as SQL;
}

const SEARCH_FUZZY_CANDIDATES = 60;

const candidateFields = {
  id: posts.id,
  slug: posts.slug,
  title: posts.title,
  dek: posts.dek,
  excerpt: posts.excerpt,
  status: posts.status,
  visibility: posts.visibility,
  publishedAt: posts.publishedAt,
  readingMinutes: posts.readingMinutes,
  categorySlug: categories.slug,
  categoryName: categories.name,
  authorName: profiles.displayName,
  coverUrl: media.url,
  coverAlt: media.altText,
  coverCredit: media.credit,
  searchText: posts.searchText,
};

async function querySearchCandidates(
  qNorm: string,
  categorySlug: string | null,
): Promise<SearchCandidateRecord[]> {
  const db = getDb();
  const tokens = qNorm ? qNorm.split(" ") : [];
  if (tokens.length === 0) return [];
  const tsQuery = tokens.map((token) => `${token}:*`).join(" & ");

  const titleNorm = normalizedSql(posts.title);
  const dekNorm = normalizedSql(posts.dek);
  const excerptNorm = normalizedSql(posts.excerpt);
  const contentNorm = sql`coalesce(${posts.searchText}, '')`;
  const categoryNorm = normalizedSql(categories.name);
  const authorNorm = normalizedSql(profiles.displayName);
  const docNorm = sql`concat_ws(' ', ${titleNorm}, ${dekNorm}, ${excerptNorm}, ${contentNorm}, ${categoryNorm}, ${authorNorm})`;
  const ftsVector = sql`to_tsvector('simple', ${docNorm})`;
  const tsQuerySql = sql`to_tsquery('simple', ${tsQuery})`;
  const ftsRankSql = sql<number>`ts_rank_cd(${ftsVector}, ${tsQuerySql})`;

  const baseWhere = and(
    publicFilter(),
    categorySlug ? eq(categories.slug, categorySlug) : undefined,
  );
  const fromBase = () =>
    db
      .select({ ...candidateFields, ftsRank: ftsRankSql })
      .from(posts)
      .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
      .leftJoin(profiles, eq(posts.authorId, profiles.id))
      .leftJoin(media, and(eq(posts.coverMediaId, media.id), eq(media.status, "active")));

  // 1) Khớp FTS chuẩn hoá (AND các token) hoặc tiêu đề chứa nguyên cụm (hữu ích
  //    cho từ khoá 1–2 ký tự khi trigram không hiệu quả).
  const exactRows = await fromBase()
    .where(
      and(
        baseWhere,
        or(sql`${ftsVector} @@ ${tsQuerySql}`, sql`${titleNorm} LIKE ${`%${qNorm}%`}`),
      ),
    )
    .orderBy(desc(ftsRankSql), desc(posts.publishedAt), desc(posts.id))
    .limit(SEARCH_MAX_CANDIDATES);

  if (exactRows.length > 0 || qNorm.length < 3) return exactRows;

  // 2) Fallback typo nhẹ (pg_trgm) chỉ khi chưa có khớp chính xác; xếp theo độ
  //    tương đồng trigram rồi để `model.ts` kiểm tra lại ở cấp token.
  const fuzzyRows = await fromBase()
    .where(and(baseWhere, sql`extensions.word_similarity(${qNorm}, ${titleNorm}) >= 0.25`))
    .orderBy(
      desc(sql`extensions.word_similarity(${qNorm}, ${titleNorm})`),
      desc(posts.publishedAt),
      desc(posts.id),
    )
    .limit(SEARCH_FUZZY_CANDIDATES);

  return fuzzyRows;
}

const getCachedSearch = unstable_cache(
  async (
    qNorm: string,
    categorySlug: string | null,
    limit: number,
    offset: number,
  ): Promise<SearchResponse> => {
    const rows = await querySearchCandidates(qNorm, categorySlug);
    return buildSearchResponse(rows, {
      q: qNorm,
      category: categorySlug,
      limit,
      offset,
      now: getCurrentDate(),
    });
  },
  ["search-results-v1"],
  { revalidate: SEARCH_REVALIDATE_SECONDS, tags: [...SEARCH_CACHE_TAGS] },
);

export interface SearchPublishedInput {
  q: string;
  category?: string | null;
  limit?: number;
  offset?: number;
}

/** Tìm bài published/public; DB lỗi hoặc thiếu env → kết quả rỗng an toàn. */
export async function searchPublishedPosts(input: SearchPublishedInput): Promise<SearchResponse> {
  const qNorm = normalizeSearchText(input.q);
  if (!qNorm) return emptySearchResponse();
  const limit = clampSearchLimit(input.limit ?? SEARCH_DEFAULT_LIMIT);
  const offset = clampSearchOffset(input.offset);
  const category = input.category?.trim() || null;

  try {
    return await getCachedSearch(qNorm, category, limit, offset);
  } catch (error) {
    const code = error instanceof Error ? error.name : "unknown";
    console.error(`[search] data source unavailable (${code}); serving empty results.`);
    return emptySearchResponse();
  }
}

async function queryTrendingSuggestions(): Promise<SearchTrendingSuggestion[]> {
  const db = getDb();
  const rows = await db
    .select({
      slug: posts.slug,
      title: posts.title,
      categoryName: categories.name,
      readingMinutes: posts.readingMinutes,
    })
    .from(posts)
    .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
    .where(publicFilter())
    .orderBy(
      sql`coalesce(${posts.editorialRank}, 2147483647) asc`,
      desc(posts.publishedAt),
      desc(posts.id),
    )
    .limit(5);

  return rows.map((row) => ({
    title: row.title,
    href: `/bai-viet/${row.slug}`,
    hint: `${row.categoryName} · ${Math.max(0, row.readingMinutes)} phút đọc`,
  }));
}

const getCachedTrendingSuggestions = unstable_cache(
  queryTrendingSuggestions,
  ["search-trending-v1"],
  {
    revalidate: SEARCH_TRENDING_REVALIDATE_SECONDS,
    tags: [...SEARCH_CACHE_TAGS, "trending", "home"],
  },
);

/** Gợi ý bài đang được chọn cho hộp thoại khi ô tìm còn trống; lỗi → rỗng. */
export async function getSearchTrendingSuggestions(): Promise<SearchTrendingSuggestion[]> {
  try {
    return await getCachedTrendingSuggestions();
  } catch (error) {
    const code = error instanceof Error ? error.name : "unknown";
    console.error(`[search] trending suggestions unavailable (${code}); serving empty list.`);
    return [];
  }
}
