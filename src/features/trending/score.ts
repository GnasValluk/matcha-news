/**
 * Công thức điểm Trending — docs/04-SEO-TRENDING.md §7.3 (P2-08).
 *
 * score = 100 × (0.45×V + 0.25×C + 0.15×S + 0.15×R) × Q
 *
 * V, C, S là percentile rank (0–1) trong tập ứng viên của cùng khung giờ;
 * R là độ mới theo half-life; Q là hệ số chất lượng biên tập (0.80–1.20).
 * Hàm thuần, không đọc DB/Redis — cron truyền số liệu đã gộp vào.
 */
export type TrendingWindow = "24h" | "7d" | "30d";

export const TRENDING_WINDOWS: readonly TrendingWindow[] = ["24h", "7d", "30d"];

/** Độ dài cửa sổ trượt (giờ UTC). */
export const WINDOW_HOURS: Readonly<Record<TrendingWindow, number>> = {
  "24h": 24,
  "7d": 168,
  "30d": 720,
};

/** Half-life của thành phần độ mới R (giờ). */
export const HALF_LIFE_HOURS: Readonly<Record<TrendingWindow, number>> = {
  "24h": 24,
  "7d": 72,
  "30d": 168,
};

export const MIN_UNIQUE_VIEWS = 20;
export const MIN_ELIGIBLE_POSTS = 3;
export const DEFAULT_RANKING_LIMIT = 10;

export const TRENDING_WEIGHTS = {
  views: 0.45,
  completion: 0.25,
  shares: 0.15,
  recency: 0.15,
} as const;

/** Làm mượt Bayesian cho tỷ lệ đọc trọn vẹn: (engaged + 20×0.40) / (views + 20). */
export const COMPLETION_PRIOR_READS = 20;
export const COMPLETION_PRIOR_RATE = 0.4;

export const QUALITY_MIN = 0.8;
export const QUALITY_MAX = 1.2;

export type TrendingDateInput = Date | string;

export interface TrendingCandidateInput {
  id: string;
  uniqueViews?: number | null;
  engagedReads?: number | null;
  shares?: number | null;
  publishedAt?: TrendingDateInput | null;
  /** Mặc định true; false thì bài không vào bảng thuật toán. */
  isTrendEligible?: boolean;
  /** Hệ số chất lượng biên tập, mặc định 1.00, kẹp trong 0.80–1.20. */
  qualityMultiplier?: number | null;
}

export interface TrendingScoreOptions {
  window: TrendingWindow;
  computedAt: TrendingDateInput;
}

export interface TrendingScoreBreakdown {
  /** Percentile rank (0–1) của unique_views. */
  viewsRank: number;
  /** Percentile rank (0–1) của tỷ lệ đọc trọn vẹn đã làm mượt. */
  completionRank: number;
  /** Percentile rank (0–1) của shares / views × 1000. */
  sharesRank: number;
  /** Tỷ lệ đọc trọn vẹn sau khi làm mượt Bayesian. */
  completionRate: number;
  /** Số lượt chia sẻ trên 1.000 lượt đọc. */
  sharesPerThousand: number;
  /** Độ mới 0–1 theo half-life của khung. */
  recency: number;
  /** Hệ số chất lượng biên tập đã kẹp. */
  quality: number;
  /** Điểm cuối cùng, làm tròn 2 chữ số thập phân. */
  score: number;
}

export interface ScoredTrendingCandidate {
  id: string;
  uniqueViews: number;
  engagedReads: number;
  shares: number;
  publishedAt: Date;
  isTrendEligible: boolean;
  qualityMultiplier: number;
  breakdown: TrendingScoreBreakdown;
}

export interface TrendingRankingResult {
  window: TrendingWindow;
  computedAt: Date;
  /** false khi < 3 bài đạt ngưỡng → giao diện dùng fallback "Biên tập chọn". */
  hasEnoughData: boolean;
  eligibleCount: number;
  items: ScoredTrendingCandidate[];
}

interface RawCandidate {
  id: string;
  uniqueViews: number;
  engagedReads: number;
  shares: number;
  publishedAt: Date;
  isTrendEligible: boolean;
  qualityMultiplier: number;
  rawRecency: number;
  completionRate: number;
  sharesPerThousand: number;
}

function parseDate(value: TrendingDateInput | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toCount(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

function normalizeQuality(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 1;
  return Math.min(QUALITY_MAX, Math.max(QUALITY_MIN, value));
}

const round = (value: number, digits: number): number => {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

/** Percentile rank (0–1): tỷ lệ ứng viên có giá trị thấp hơn / (n − 1). */
export function percentileRank(value: number, population: readonly number[]): number {
  if (population.length <= 1) return 1;
  let below = 0;
  for (const item of population) {
    if (item < value) below += 1;
  }
  return below / (population.length - 1);
}

/** Tỷ lệ đọc trọn vẹn có làm mượt Bayesian, kẹp engaged_reads theo unique_views. */
export function bayesianCompletionRate(engagedReads: number, uniqueViews: number): number {
  const views = Math.max(0, uniqueViews);
  const reads = Math.min(views, Math.max(0, engagedReads));
  return (
    (reads + COMPLETION_PRIOR_READS * COMPLETION_PRIOR_RATE) / (views + COMPLETION_PRIOR_READS)
  );
}

/** Số lượt chia sẻ trên 1.000 lượt đọc. */
export function sharesPerThousand(shares: number, uniqueViews: number): number {
  if (uniqueViews <= 0) return 0;
  return (Math.max(0, shares) / uniqueViews) * 1000;
}

/** Độ mới R = 2^(−age_hours / half_life); bài tương lai coi như age = 0. */
export function recencyFactor(publishedAt: Date, computedAt: Date, window: TrendingWindow): number {
  const ageHours = Math.max(0, (computedAt.getTime() - publishedAt.getTime()) / 3_600_000);
  return 2 ** (-ageHours / HALF_LIFE_HOURS[window]);
}

function prepareCandidates(
  candidates: readonly TrendingCandidateInput[],
  computedAt: Date,
  window: TrendingWindow,
): RawCandidate[] {
  const seen = new Set<string>();
  const prepared: RawCandidate[] = [];
  for (const candidate of candidates) {
    if (!candidate || typeof candidate.id !== "string" || candidate.id.trim() === "") continue;
    if (seen.has(candidate.id)) continue;
    if (candidate.isTrendEligible === false) continue;
    const publishedAt = parseDate(candidate.publishedAt);
    if (!publishedAt) continue;
    const uniqueViews = toCount(candidate.uniqueViews);
    if (uniqueViews < MIN_UNIQUE_VIEWS) continue;
    const engagedReads = Math.min(uniqueViews, toCount(candidate.engagedReads));
    const shares = toCount(candidate.shares);
    seen.add(candidate.id);
    prepared.push({
      id: candidate.id,
      uniqueViews,
      engagedReads,
      shares,
      publishedAt,
      isTrendEligible: true,
      qualityMultiplier: normalizeQuality(candidate.qualityMultiplier),
      rawRecency: recencyFactor(publishedAt, computedAt, window),
      completionRate: bayesianCompletionRate(engagedReads, uniqueViews),
      sharesPerThousand: sharesPerThousand(shares, uniqueViews),
    });
  }
  return prepared;
}

/**
 * Tính điểm cho mọi ứng viên đạt ngưỡng, chưa sắp xếp.
 * Ứng viên < 20 unique views, bị loại, trùng id hoặc thiếu published_at bị bỏ qua.
 */
export function computeTrendingScores(
  candidates: readonly TrendingCandidateInput[],
  options: TrendingScoreOptions,
): ScoredTrendingCandidate[] {
  const computedAt = parseDate(options.computedAt);
  if (!computedAt) throw new RangeError("computedAt không hợp lệ");
  if (!TRENDING_WINDOWS.includes(options.window)) {
    throw new RangeError(`Khung thời gian không hợp lệ: ${String(options.window)}`);
  }

  const raw = prepareCandidates(candidates, computedAt, options.window);
  const viewsPopulation = raw.map((item) => item.uniqueViews);
  const completionPopulation = raw.map((item) => item.completionRate);
  const sharesPopulation = raw.map((item) => item.sharesPerThousand);

  return raw.map((item) => {
    const viewsRank = percentileRank(item.uniqueViews, viewsPopulation);
    const completionRank = percentileRank(item.completionRate, completionPopulation);
    const sharesRank = percentileRank(item.sharesPerThousand, sharesPopulation);
    const weighted =
      TRENDING_WEIGHTS.views * viewsRank +
      TRENDING_WEIGHTS.completion * completionRank +
      TRENDING_WEIGHTS.shares * sharesRank +
      TRENDING_WEIGHTS.recency * item.rawRecency;
    const score = round(100 * weighted * item.qualityMultiplier, 2);
    return {
      id: item.id,
      uniqueViews: item.uniqueViews,
      engagedReads: item.engagedReads,
      shares: item.shares,
      publishedAt: item.publishedAt,
      isTrendEligible: item.isTrendEligible,
      qualityMultiplier: item.qualityMultiplier,
      breakdown: {
        viewsRank,
        completionRank,
        sharesRank,
        completionRate: item.completionRate,
        sharesPerThousand: item.sharesPerThousand,
        recency: item.rawRecency,
        quality: item.qualityMultiplier,
        score,
      },
    };
  });
}

function compareCandidates(a: ScoredTrendingCandidate, b: ScoredTrendingCandidate): number {
  if (b.breakdown.score !== a.breakdown.score) return b.breakdown.score - a.breakdown.score;
  if (b.uniqueViews !== a.uniqueViews) return b.uniqueViews - a.uniqueViews;
  const timeDiff = b.publishedAt.getTime() - a.publishedAt.getTime();
  if (timeDiff !== 0) return timeDiff;
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

/**
 * Xếp hạng ứng viên cho một khung giờ. Khi < 3 bài đủ ngưỡng, trả `items: []`
 * và `hasEnoughData: false` để trang dùng fallback biên tập (không hiện top giả).
 */
export function rankTrending(
  candidates: readonly TrendingCandidateInput[],
  options: TrendingScoreOptions & { limit?: number },
): TrendingRankingResult {
  const computedAt = parseDate(options.computedAt);
  if (!computedAt) throw new RangeError("computedAt không hợp lệ");
  const scored = computeTrendingScores(candidates, options);
  const hasEnoughData = scored.length >= MIN_ELIGIBLE_POSTS;
  const requestedLimit = toCount(options.limit);
  const limit = requestedLimit > 0 ? requestedLimit : DEFAULT_RANKING_LIMIT;
  const items = hasEnoughData ? [...scored].sort(compareCandidates).slice(0, limit) : [];
  return {
    window: options.window,
    computedAt,
    hasEnoughData,
    eligibleCount: scored.length,
    items,
  };
}
