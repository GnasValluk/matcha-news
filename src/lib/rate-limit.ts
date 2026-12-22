/**
 * Rate limit cửa sổ trượt trong bộ nhớ (docs/AGENTS.md §2.4 — form công khai:
 * newsletter, tìm kiếm, events, đăng ký…). Dùng cho dev/single-instance hoặc
 * lớp fallback khi chưa cấu hình Upstash; production nhiều instance nên thay
 * bằng store dùng chung qua interface `consume`/`peek` tương đương.
 */
export interface RateLimitRule {
  /** Số lượt tối đa trong một cửa sổ. */
  limit: number;
  /** Độ dài cửa sổ (mili giây). */
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  /** Số lượt còn lại sau lần kiểm tra này. */
  remaining: number;
  /** Số lượt còn hiệu lực trong cửa sổ sau lần kiểm tra này. */
  hits: number;
  /** Mốc thời gian (ms epoch) lượt cũ nhất hết hạn — cửa sổ mở lại. */
  resetAt: number;
  /** Thời gian (ms) cần chờ trước khi thử lại; 0 nếu đang được phép. */
  retryAfterMs: number;
}

export interface SlidingWindowRateLimiterOptions {
  /** Đồng hồ tiêm được để test; mặc định Date.now. */
  now?: () => number;
  /** Giới hạn số key lưu trong bộ nhớ (mặc định 10.000). */
  maxKeys?: number;
}

export const DEFAULT_MAX_KEYS = 10_000;

function assertRule(rule: RateLimitRule): void {
  if (!Number.isInteger(rule.limit) || rule.limit < 1) {
    throw new RangeError(`Rate limit không hợp lệ: limit=${String(rule.limit)}`);
  }
  if (!Number.isFinite(rule.windowMs) || rule.windowMs <= 0) {
    throw new RangeError(`Rate limit không hợp lệ: windowMs=${String(rule.windowMs)}`);
  }
}

function assertKey(key: string): void {
  if (typeof key !== "string" || key.trim() === "") {
    throw new RangeError("Rate limit key không được rỗng");
  }
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly now: () => number;
  private readonly maxKeys: number;

  constructor(options: SlidingWindowRateLimiterOptions = {}) {
    this.now = options.now ?? Date.now;
    const maxKeys = options.maxKeys ?? DEFAULT_MAX_KEYS;
    this.maxKeys = Number.isInteger(maxKeys) && maxKeys > 0 ? maxKeys : DEFAULT_MAX_KEYS;
  }

  /** Số key đang được theo dõi trong bộ nhớ. */
  get size(): number {
    return this.buckets.size;
  }

  private aliveHits(key: string, rule: RateLimitRule, now: number): number[] {
    const cutoff = now - rule.windowMs;
    const hits = this.buckets.get(key);
    if (!hits) return [];
    const alive = hits.filter((timestamp) => timestamp > cutoff);
    if (alive.length === 0) this.buckets.delete(key);
    else this.buckets.set(key, alive);
    return alive;
  }

  private evaluate(key: string, rule: RateLimitRule, consume: boolean): RateLimitResult {
    assertKey(key);
    assertRule(rule);
    const now = this.now();
    const alive = this.aliveHits(key, rule, now);
    const blocked = alive.length >= rule.limit;
    let hits = alive;

    if (consume && !blocked) {
      if (!this.buckets.has(key) && this.buckets.size >= this.maxKeys) {
        const oldest = this.buckets.keys().next().value;
        if (oldest !== undefined) this.buckets.delete(oldest);
      }
      hits = [...alive, now];
      this.buckets.set(key, hits);
    }

    const oldest = hits[0];
    const resetAt = oldest === undefined ? now : oldest + rule.windowMs;
    const allowed = !blocked;
    return {
      allowed,
      limit: rule.limit,
      remaining: Math.max(0, rule.limit - hits.length),
      hits: hits.length,
      resetAt,
      retryAfterMs: allowed ? 0 : Math.max(0, resetAt - now),
    };
  }

  /** Ghi nhận một lượt nếu còn trong hạn mức; vượt hạn mức thì không ghi thêm. */
  consume(key: string, rule: RateLimitRule): RateLimitResult {
    return this.evaluate(key, rule, true);
  }

  /** Xem trước trạng thái mà không tiêu lượt. */
  peek(key: string, rule: RateLimitRule): RateLimitResult {
    return this.evaluate(key, rule, false);
  }

  /** Xoá lịch sử của một key, hoặc toàn bộ nếu không truyền key. */
  reset(key?: string): void {
    if (key === undefined) this.buckets.clear();
    else this.buckets.delete(key);
  }
}
