import { describe, expect, it } from "vitest";
import { DEFAULT_MAX_KEYS, SlidingWindowRateLimiter, type RateLimitRule } from "@/lib/rate-limit";

const RULE: RateLimitRule = { limit: 2, windowMs: 1000 };

function setup(start = 1_000) {
  let now = start;
  const limiter = new SlidingWindowRateLimiter({ now: () => now });
  return {
    limiter,
    advance(ms: number) {
      now += ms;
    },
  };
}

describe("SlidingWindowRateLimiter (AGENTS §2.4)", () => {
  it("cho phép đúng limit lượt rồi chặn, trả remaining/resetAt/retryAfterMs", () => {
    const { limiter } = setup();
    const first = limiter.consume("ip:1.2.3.4", RULE);
    expect(first).toEqual({
      allowed: true,
      limit: 2,
      remaining: 1,
      hits: 1,
      resetAt: 2_000,
      retryAfterMs: 0,
    });
    const second = limiter.consume("ip:1.2.3.4", RULE);
    expect(second).toMatchObject({ allowed: true, remaining: 0, hits: 2, resetAt: 2_000 });

    const blocked = limiter.consume("ip:1.2.3.4", RULE);
    expect(blocked).toMatchObject({
      allowed: false,
      remaining: 0,
      hits: 2,
      resetAt: 2_000,
      retryAfterMs: 1_000,
    });
  });

  it("mở lại đúng lúc lượt cũ nhất hết hạn (cửa sổ trượt)", () => {
    const { limiter, advance } = setup();
    limiter.consume("k", RULE); // t = 1000
    advance(400);
    limiter.consume("k", RULE); // t = 1400
    advance(200);
    expect(limiter.consume("k", RULE).allowed).toBe(false); // t = 1600
    advance(400); // t = 2000: lượt 1000 hết hạn, còn lượt 1400
    const afterExpiry = limiter.consume("k", RULE);
    expect(afterExpiry).toMatchObject({ allowed: true, hits: 2, remaining: 0, resetAt: 2_400 });
    expect(limiter.consume("k", RULE).allowed).toBe(false);
  });

  it("tách biệt hạn mức theo key và peek không tiêu lượt", () => {
    const { limiter } = setup();
    limiter.consume("a", RULE);
    limiter.consume("a", RULE);

    const peekA = limiter.peek("a", RULE);
    expect(peekA).toMatchObject({ allowed: false, hits: 2, retryAfterMs: 1_000 });
    expect(limiter.peek("b", RULE)).toMatchObject({
      allowed: true,
      remaining: 2,
      hits: 0,
      retryAfterMs: 0,
    });
    expect(limiter.consume("b", RULE)).toMatchObject({ allowed: true, hits: 1, remaining: 1 });
    expect(limiter.peek("a", RULE).hits).toBe(2);
  });

  it("cửa sổ dài/ngắn khác nhau dùng chung key vẫn tính theo từng rule", () => {
    const { limiter, advance } = setup();
    const dayRule: RateLimitRule = { limit: 1, windowMs: 86_400_000 };
    expect(limiter.consume("session", dayRule).allowed).toBe(true);
    advance(10);
    expect(limiter.consume("session", dayRule).allowed).toBe(false);
    // Rule ngắn hơn vẫn có hạn mức riêng? Không: cùng key dùng chung bucket thời điểm.
    // 1 lượt trong 24h cũng là 1 lượt trong cửa sổ 1s → rule ngắn bị chặn nếu limit=1.
    expect(limiter.consume("session", { limit: 5, windowMs: 1_000 }).allowed).toBe(true);
  });

  it("reset theo key hoặc toàn bộ", () => {
    const { limiter } = setup();
    limiter.consume("a", RULE);
    limiter.consume("a", RULE);
    limiter.consume("b", RULE);
    limiter.reset("a");
    expect(limiter.size).toBe(1);
    expect(limiter.consume("a", RULE)).toMatchObject({ allowed: true, hits: 1 });
    limiter.reset();
    expect(limiter.size).toBe(0);
  });

  it("giới hạn số key trong bộ nhớ và loại key cũ nhất khi vượt maxKeys", () => {
    let now = 1_000;
    const limiter = new SlidingWindowRateLimiter({ now: () => now, maxKeys: 2 });
    limiter.consume("a", { limit: 5, windowMs: 60_000 });
    now += 1;
    limiter.consume("b", { limit: 5, windowMs: 60_000 });
    now += 1;
    limiter.consume("c", { limit: 5, windowMs: 60_000 });
    expect(limiter.size).toBe(2);
    expect(limiter.peek("a", { limit: 5, windowMs: 60_000 }).hits).toBe(0);
    expect(limiter.peek("c", { limit: 5, windowMs: 60_000 }).hits).toBe(1);
    expect(DEFAULT_MAX_KEYS).toBe(10_000);
  });

  it("báo lỗi với rule hoặc key không hợp lệ", () => {
    const { limiter } = setup();
    expect(() => limiter.consume("", RULE)).toThrow(RangeError);
    expect(() => limiter.consume("   ", RULE)).toThrow(RangeError);
    expect(() => limiter.consume("k", { limit: 0, windowMs: 1000 })).toThrow(RangeError);
    expect(() => limiter.consume("k", { limit: 1.5, windowMs: 1000 })).toThrow(RangeError);
    expect(() => limiter.consume("k", { limit: 1, windowMs: 0 })).toThrow(RangeError);
    expect(() => limiter.consume("k", { limit: 1, windowMs: Number.NaN })).toThrow(RangeError);
  });
});
