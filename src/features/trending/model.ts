/**
 * Hàm thuần dựng dữ liệu trang `/xu-huong` (P2-08) từ bài đã join và snapshot.
 *
 * Luật (docs/04-SEO-TRENDING.md §7.3, §7.5, §7.6):
 * - Chỉ bài `published` + `public` + `published_at <= now`.
 * - Mỗi khung: lấy batch snapshot `computed_at` mới nhất; chỉ nhận bài còn
 *   visible + `is_trend_eligible` + `views >= 20`; cần >= 3 bài đạt ngưỡng mới
 *   hiển thị bảng thuật toán, nếu không dùng fallback biên tập.
 * - Fallback: xếp theo `editorial_rank` tăng dần (rồi mới nhất), cùng một danh
 *   sách cho cả ba khung và ghi rõ `isFallback = true` — không bịa thứ hạng.
 * - Delta: có snapshot trước cùng khung thì tính `prevRank - rank`; không có
 *   (hoặc bài mới vào bảng) thì gắn "new" nếu publish trong 48 giờ.
 * - "Biên tập chọn" tách riêng khỏi bảng thuật toán; ở chế độ fallback chính
 *   danh sách biên tập là bảng nên không lặp lại section riêng.
 */
import { getCurrentDate, parseDateOrNull, toUtcIsoString } from "@/lib/date";
import {
  DEFAULT_RANKING_LIMIT,
  MIN_ELIGIBLE_POSTS,
  MIN_UNIQUE_VIEWS,
  TRENDING_WINDOWS,
  type TrendingWindow,
} from "./score";
import type {
  TrendingCard,
  TrendingDataInput,
  TrendingEditorialPick,
  TrendingModelOptions,
  TrendingPageData,
  TrendingPostRecord,
  TrendingRangeData,
  TrendingRankedCard,
  TrendingSnapshotRow,
  TrendingSnapshotSet,
} from "./types";

export const TRENDING_PAGE_PATH = "/xu-huong";
export const TRENDING_PAGE_TITLE = "Đang được nhắc nhiều";
export const TRENDING_PAGE_DESCRIPTION =
  "Bảng xu hướng Matcha @ News: bài đang được đọc và chia sẻ nhiều nhất trong 24 giờ, 7 ngày, 30 ngày — tiêu chí minh bạch, Biên tập chọn tách riêng.";
export const TRENDING_PAGE_LIMIT = DEFAULT_RANKING_LIMIT;
export const TRENDING_EDITORIAL_PICKS_LIMIT = 3;
export const TRENDING_EDITORIAL_PICK_REASON = "Do biên tập chọn";
export const TRENDING_NEW_WINDOW_HOURS = 48;

interface VisiblePost extends TrendingPostRecord {
  published: Date;
  publishedIso: string;
}

function toVisiblePost(row: TrendingPostRecord, now: Date): VisiblePost | null {
  if (row.status !== "published" || row.visibility !== "public") return null;
  if (row.publishedAt === null || row.publishedAt === undefined) return null;
  const published = parseDateOrNull(row.publishedAt);
  if (!published) return null;
  if (published.getTime() > now.getTime()) return null;
  return { ...row, published, publishedIso: toUtcIsoString(published) };
}

function toTrendingCard(row: VisiblePost): TrendingCard {
  const author = row.authorName?.trim();
  const excerpt = row.dek.trim() || row.excerpt.trim();
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt,
    href: `/bai-viet/${row.slug}`,
    category: { name: row.categoryName, href: `/chu-de/${row.categorySlug}` },
    ...(author ? { author } : {}),
    publishedAt: row.publishedIso,
    readingMinutes: row.readingMinutes,
  };
}

const compareEditorialRank = (a: VisiblePost, b: VisiblePost): number =>
  (a.editorialRank ?? Number.MAX_SAFE_INTEGER) - (b.editorialRank ?? Number.MAX_SAFE_INTEGER) ||
  b.published.getTime() - a.published.getTime() ||
  a.id.localeCompare(b.id);

function positiveLimit(value: number | undefined, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return fallback;
  return Math.floor(value);
}

interface SnapshotBatch {
  computedAt: Date;
  rows: TrendingSnapshotRow[];
}

function latestBatch(
  rows: readonly TrendingSnapshotRow[],
  window: TrendingWindow,
  beforeTime?: number,
): SnapshotBatch | null {
  let latest: Date | null = null;
  for (const row of rows) {
    if (row.window !== window) continue;
    const at = parseDateOrNull(row.computedAt);
    if (!at) continue;
    if (beforeTime !== undefined && at.getTime() >= beforeTime) continue;
    if (!latest || at.getTime() > latest.getTime()) latest = at;
  }
  if (!latest) return null;
  const latestTime = latest.getTime();
  return {
    computedAt: latest,
    rows: rows.filter(
      (row) => row.window === window && parseDateOrNull(row.computedAt)?.getTime() === latestTime,
    ),
  };
}

function previousRankMap(batch: SnapshotBatch | null): Map<string, number> {
  const ranks = new Map<string, number>();
  if (!batch) return ranks;
  for (const row of batch.rows) {
    if (!Number.isFinite(row.rank) || row.rank < 1) continue;
    const current = ranks.get(row.postId);
    if (current === undefined || row.rank < current) ranks.set(row.postId, row.rank);
  }
  return ranks;
}

function resolveSnapshotRange(
  window: TrendingWindow,
  snapshots: TrendingSnapshotSet,
  visibleById: ReadonlyMap<string, VisiblePost>,
  now: Date,
  limit: number,
): TrendingRangeData | null {
  const current = latestBatch(snapshots.current, window);
  if (!current) return null;
  const previous = latestBatch(snapshots.previous ?? [], window, current.computedAt.getTime());
  const previousRanks = previousRankMap(previous);

  const seen = new Set<string>();
  const eligible: Array<{ row: TrendingSnapshotRow; post: VisiblePost }> = [];
  for (const row of current.rows) {
    if (seen.has(row.postId)) continue;
    if (!Number.isFinite(row.rank) || row.rank < 1) continue;
    if (!Number.isFinite(row.views) || row.views < MIN_UNIQUE_VIEWS) continue;
    const post = visibleById.get(row.postId);
    if (!post || post.isTrendEligible === false) continue;
    seen.add(row.postId);
    eligible.push({ row, post });
  }
  if (eligible.length < MIN_ELIGIBLE_POSTS) return null;

  eligible.sort(
    (a, b) =>
      a.row.rank - b.row.rank ||
      b.row.views - a.row.views ||
      a.row.postId.localeCompare(b.row.postId),
  );

  const items: TrendingRankedCard[] = eligible.slice(0, limit).map(({ row, post }) => {
    const card = toTrendingCard(post);
    const previousRank = previousRanks.get(post.id);
    let delta: TrendingRankedCard["delta"];
    if (previousRank !== undefined) {
      const diff = previousRank - row.rank;
      if (diff !== 0) delta = diff;
    } else {
      const ageHours = (now.getTime() - post.published.getTime()) / 3_600_000;
      if (ageHours >= 0 && ageHours <= TRENDING_NEW_WINDOW_HOURS) delta = "new";
    }
    return {
      ...card,
      rank: Math.floor(row.rank),
      ...(delta !== undefined ? { delta } : {}),
      ...(typeof row.score === "number" && Number.isFinite(row.score) ? { score: row.score } : {}),
      views: Math.floor(row.views),
    };
  });

  return {
    isFallback: false,
    updatedAt: toUtcIsoString(current.computedAt),
    items,
  };
}

function buildFallbackRange(
  editorialRanked: readonly VisiblePost[],
  limit: number,
): TrendingRangeData {
  return {
    isFallback: true,
    items: editorialRanked.slice(0, limit).map((post, index) => ({
      ...toTrendingCard(post),
      rank: index + 1,
    })),
  };
}

function toEditorialPick(post: VisiblePost): TrendingEditorialPick {
  const card = toTrendingCard(post);
  return {
    id: card.id,
    title: card.title,
    href: card.href,
    reason: TRENDING_EDITORIAL_PICK_REASON,
    category: card.category.name,
    categoryHref: card.category.href,
  };
}

export function buildTrendingPageData(
  input: TrendingDataInput,
  options: TrendingModelOptions = {},
): TrendingPageData {
  const requestedNow = options.now ?? getCurrentDate();
  const now = parseDateOrNull(requestedNow) ?? getCurrentDate();
  const limit = positiveLimit(options.limit, TRENDING_PAGE_LIMIT);

  const visible = input.posts
    .map((row) => toVisiblePost(row, now))
    .filter((row): row is VisiblePost => row !== null);
  const visibleById = new Map(visible.map((post) => [post.id, post]));
  const editorialRanked = visible
    .filter((row) => typeof row.editorialRank === "number")
    .sort(compareEditorialRank);

  const snapshots: TrendingSnapshotSet = input.snapshots ?? { current: [], previous: [] };
  const ranges = {} as Record<TrendingWindow, TrendingRangeData>;
  for (const window of TRENDING_WINDOWS) {
    ranges[window] =
      resolveSnapshotRange(window, snapshots, visibleById, now, limit) ??
      buildFallbackRange(editorialRanked, limit);
  }

  const hasLiveRanking = TRENDING_WINDOWS.some((window) => !ranges[window].isFallback);
  const liveIds = new Set(
    TRENDING_WINDOWS.flatMap((window) =>
      ranges[window].isFallback ? [] : ranges[window].items.map((item) => item.id),
    ),
  );
  const editorialPicks = hasLiveRanking
    ? editorialRanked
        .filter((post) => !liveIds.has(post.id))
        .slice(0, TRENDING_EDITORIAL_PICKS_LIMIT)
        .map(toEditorialPick)
    : [];

  return { ranges, editorialPicks, hasLiveRanking, dataAvailable: true };
}

/** Dữ liệu rỗng an toàn (thiếu env DB/DB lỗi) — vẫn dựng đủ khung 3 tab + empty state Matchi. */
export function createEmptyTrendingPageData(): TrendingPageData {
  const emptyRange = (): TrendingRangeData => ({ isFallback: true, items: [] });
  return {
    ranges: {
      "24h": emptyRange(),
      "7d": emptyRange(),
      "30d": emptyRange(),
    },
    editorialPicks: [],
    hasLiveRanking: false,
    dataAvailable: false,
  };
}

/** Danh sách chính cho JSON-LD: ưu tiên khung có nội dung theo thứ tự 24h → 7d → 30d. */
export function selectPrimaryTrendingItems(data: TrendingPageData): TrendingRankedCard[] {
  for (const window of TRENDING_WINDOWS) {
    const items = data.ranges[window].items;
    if (items.length > 0) return items;
  }
  return [];
}

/** Thời điểm cập nhật hiển thị chung trên bảng: lấy snapshot thật đầu tiên có trong 3 khung. */
export function selectTrendingUpdatedAt(data: TrendingPageData): string | undefined {
  for (const window of TRENDING_WINDOWS) {
    const updatedAt = data.ranges[window].updatedAt;
    if (updatedAt) return updatedAt;
  }
  return undefined;
}
