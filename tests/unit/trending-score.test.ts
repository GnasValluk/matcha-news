import { describe, expect, it } from "vitest";
import {
  COMPLETION_PRIOR_READS,
  COMPLETION_PRIOR_RATE,
  HALF_LIFE_HOURS,
  MIN_UNIQUE_VIEWS,
  bayesianCompletionRate,
  computeTrendingScores,
  percentileRank,
  rankTrending,
  recencyFactor,
  sharesPerThousand,
  type TrendingCandidateInput,
} from "@/features/trending/score";

const NOW = new Date("2026-12-22T03:00:00.000Z");
const hoursAgo = (hours: number): Date => new Date(NOW.getTime() - hours * 3_600_000);

function candidate(
  overrides: Partial<TrendingCandidateInput> & { id: string },
): TrendingCandidateInput {
  return {
    uniqueViews: 100,
    engagedReads: 50,
    shares: 5,
    publishedAt: hoursAgo(2),
    isTrendEligible: true,
    qualityMultiplier: 1,
    ...overrides,
  };
}

describe("Công thức Trending — thành phần chuẩn hoá (§7.3)", () => {
  it("tính percentile rank (0–1) ổn định, không phụ thuộc thứ tự đầu vào", () => {
    expect(percentileRank(10, [10, 20, 30])).toBe(0);
    expect(percentileRank(20, [10, 20, 30])).toBe(0.5);
    expect(percentileRank(30, [10, 20, 30])).toBe(1);
    expect(percentileRank(20, [30, 10, 20])).toBe(0.5);
    // Đồng hạng nhận cùng percentile (số phần tử thấp hơn / (n − 1))
    expect(percentileRank(20, [10, 20, 20, 30])).toBeCloseTo(1 / 3, 10);
    expect(percentileRank(42, [42])).toBe(1);
  });

  it("làm mượt Bayesian tỷ lệ đọc trọn vẹn và kẹp engaged_reads theo views", () => {
    const prior = COMPLETION_PRIOR_READS * COMPLETION_PRIOR_RATE;
    expect(bayesianCompletionRate(0, 0)).toBeCloseTo(0.4, 10);
    expect(bayesianCompletionRate(20, 20)).toBeCloseTo(28 / 40, 10);
    expect(bayesianCompletionRate(20, 100)).toBeCloseTo((20 + prior) / 120, 10);
    // engaged_reads vượt unique_views không thể tạo tỷ lệ > 1
    expect(bayesianCompletionRate(500, 100)).toBeCloseTo(108 / 120, 10);
    expect(bayesianCompletionRate(10_000, 10_000)).toBeLessThan(1);
    expect(bayesianCompletionRate(10_000, 10_000)).toBeGreaterThan(0.99);
    expect(bayesianCompletionRate(10, 100)).toBeLessThan(bayesianCompletionRate(20, 100));
  });

  it("tính shares/1.000 views và độ mới theo half-life từng khung", () => {
    expect(sharesPerThousand(0, 100)).toBe(0);
    expect(sharesPerThousand(5, 100)).toBe(50);
    expect(sharesPerThousand(5, 0)).toBe(0);

    const published = hoursAgo(HALF_LIFE_HOURS["24h"]);
    expect(recencyFactor(published, NOW, "24h")).toBeCloseTo(0.5, 10);
    expect(recencyFactor(hoursAgo(HALF_LIFE_HOURS["7d"]), NOW, "7d")).toBeCloseTo(0.5, 10);
    expect(recencyFactor(hoursAgo(HALF_LIFE_HOURS["30d"]), NOW, "30d")).toBeCloseTo(0.5, 10);
    expect(recencyFactor(hoursAgo(-3), NOW, "24h")).toBe(1);
  });
});

describe("Xếp hạng Trending — bộ dữ liệu cố định (§7.3, §7.7)", () => {
  it("bỏ bài dưới 20 unique views, bài bị loại, thiếu ngày hoặc trùng id", () => {
    const scored = computeTrendingScores(
      [
        candidate({ id: "du-nguong", uniqueViews: MIN_UNIQUE_VIEWS }),
        candidate({ id: "it-view", uniqueViews: 19 }),
        candidate({ id: "bi-loai", isTrendEligible: false }),
        candidate({ id: "thieu-ngay", publishedAt: null }),
        candidate({ id: "ngay-loi", publishedAt: "khong-phai-ngay" }),
        candidate({ id: "du-nguong", uniqueViews: 999 }),
      ],
      { window: "24h", computedAt: NOW },
    );
    expect(scored.map((item) => item.id)).toEqual(["du-nguong"]);
    expect(scored[0]?.uniqueViews).toBe(20);
  });

  it("trả hasEnoughData=false và items rỗng khi < 3 bài đạt ngưỡng", () => {
    const result = rankTrending(
      [candidate({ id: "a" }), candidate({ id: "b" }), candidate({ id: "c", uniqueViews: 5 })],
      { window: "24h", computedAt: NOW },
    );
    expect(result.hasEnoughData).toBe(false);
    expect(result.eligibleCount).toBe(2);
    expect(result.items).toEqual([]);
  });

  it("xếp bài viral lên đầu, bài cũ tụt và so sánh đúng thứ tự với bộ dữ liệu cố định", () => {
    const result = rankTrending(
      [
        candidate({
          id: "viral",
          uniqueViews: 5000,
          engagedReads: 3500,
          shares: 600,
          publishedAt: hoursAgo(1),
        }),
        candidate({
          id: "moi",
          uniqueViews: 200,
          engagedReads: 120,
          shares: 12,
          publishedAt: hoursAgo(1),
        }),
        candidate({
          id: "cu",
          uniqueViews: 200,
          engagedReads: 120,
          shares: 12,
          publishedAt: hoursAgo(300),
        }),
        candidate({
          id: "it",
          uniqueViews: 25,
          engagedReads: 5,
          shares: 0,
          publishedAt: hoursAgo(1),
        }),
      ],
      { window: "7d", computedAt: NOW, limit: 10 },
    );

    expect(result.hasEnoughData).toBe(true);
    expect(result.eligibleCount).toBe(4);
    expect(result.items.map((item) => item.id)).toEqual(["viral", "moi", "cu", "it"]);

    const [viral, moi, cu] = result.items;
    expect(viral?.breakdown.score).toBeGreaterThan(moi?.breakdown.score ?? Infinity);
    expect(viral?.breakdown).toMatchObject({
      viewsRank: 1,
      completionRank: 1,
      sharesRank: 1,
      quality: 1,
    });
    expect(viral?.breakdown.score).toBeCloseTo(
      100 * (0.45 * 1 + 0.25 * 1 + 0.15 * 1 + 0.15 * viral!.breakdown.recency),
      2,
    );
    expect(moi?.breakdown.viewsRank).toBeCloseTo(1 / 3, 10);
    expect(moi!.breakdown.score).toBeGreaterThan(cu!.breakdown.score);
    expect(moi!.breakdown.recency).toBeGreaterThan(cu!.breakdown.recency);
    expect(cu?.breakdown.viewsRank).toBeCloseTo(1 / 3, 10);
  });

  it("áp hệ số chất lượng biên tập trong khoảng 0.80–1.20 và mặc định 1.00", () => {
    const [low, high, clampedHigh, clampedLow, missing] = computeTrendingScores(
      [
        candidate({ id: "low", qualityMultiplier: 0.8 }),
        candidate({ id: "high", qualityMultiplier: 1.2 }),
        candidate({ id: "cao-qua", qualityMultiplier: 5 }),
        candidate({ id: "thap-qua", qualityMultiplier: 0.1 }),
        candidate({ id: "mac-dinh", qualityMultiplier: null }),
      ],
      { window: "24h", computedAt: NOW },
    );
    expect(clampedHigh?.breakdown.quality).toBe(1.2);
    expect(clampedLow?.breakdown.quality).toBe(0.8);
    expect(missing?.breakdown.quality).toBe(1);
    expect(high!.breakdown.score / low!.breakdown.score).toBeGreaterThan(1.4);
  });

  it("tie-break tất định: score → unique_views → published_at mới hơn → id tăng dần", () => {
    const result = rankTrending(
      [
        candidate({ id: "b", publishedAt: hoursAgo(1) }),
        candidate({ id: "a", publishedAt: hoursAgo(1) }),
        candidate({ id: "c", publishedAt: hoursAgo(1) }),
      ],
      { window: "24h", computedAt: NOW },
    );
    expect(result.items.map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(new Set(result.items.map((item) => item.breakdown.score)).size).toBe(1);

    const newerWins = rankTrending(
      [
        candidate({ id: "cu", publishedAt: hoursAgo(48) }),
        candidate({ id: "moi", publishedAt: hoursAgo(1) }),
        candidate({ id: "khac", publishedAt: hoursAgo(1), shares: 50 }),
      ],
      { window: "24h", computedAt: NOW },
    );
    expect(newerWins.items[0]?.id).toBe("khac");
    expect(newerWins.items[1]?.id).toBe("moi");
    expect(newerWins.items[2]?.id).toBe("cu");
  });

  it("không phụ thuộc thứ tự đầu vào, cắt theo limit và chặn khung/ngày không hợp lệ", () => {
    const input = [
      candidate({ id: "a", uniqueViews: 40 }),
      candidate({ id: "b", uniqueViews: 80, shares: 30 }),
      candidate({ id: "c", uniqueViews: 160, engagedReads: 150 }),
      candidate({ id: "d", uniqueViews: 300, engagedReads: 280, publishedAt: hoursAgo(0.2) }),
    ];
    const first = rankTrending(input, { window: "24h", computedAt: NOW, limit: 2 });
    const second = rankTrending([...input].reverse(), { window: "24h", computedAt: NOW, limit: 2 });
    expect(first.items.map((item) => item.id)).toEqual(second.items.map((item) => item.id));
    expect(first.items).toHaveLength(2);
    expect(first.items.map((item) => item.id)).toEqual(["d", "c"]);

    expect(() => rankTrending(input, { window: "48h" as never, computedAt: NOW })).toThrow(
      RangeError,
    );
    expect(() => rankTrending(input, { window: "24h", computedAt: "lỗi" })).toThrow(RangeError);
  });
});
