/**
 * Giới hạn tần suất cho cổng cộng tác viên (P3-08, docs/03 §12.1).
 *
 * - Bộ nhớ tiến trình giống auth (dev/single-instance; production nhiều instance
 *   sẽ chuyển sang Upstash ở Phase 4).
 * - Khoá là băm SHA-256 của `userId + IP` — không lưu/không trả IP thô.
 */
import { createHash } from "node:crypto";
import type { RateLimitRule, RateLimitResult, SlidingWindowRateLimiter } from "@/lib/rate-limit";

/** 5 đơn / 10 phút / tài khoản+IP — đủ cho người thật, chặn spam hàng loạt. */
export const CONTRIBUTOR_APPLY_RATE_LIMIT_RULE: RateLimitRule = {
  limit: 5,
  windowMs: 10 * 60_000,
};

/** Rút đơn tối đa 10 lượt / 10 phút / tài khoản+IP. */
export const CONTRIBUTOR_WITHDRAW_RATE_LIMIT_RULE: RateLimitRule = {
  limit: 10,
  windowMs: 10 * 60_000,
};

export function hashContributorRateKey(scope: string, userId: string, ip: string): string {
  return createHash("sha256")
    .update(`contributors:${scope}:${userId}:${ip}`)
    .digest("hex")
    .slice(0, 32);
}

export function checkContributorRateLimit(
  limiter: SlidingWindowRateLimiter,
  scope: string,
  userId: string,
  ip: string,
): RateLimitResult {
  const rule =
    scope === "withdraw" ? CONTRIBUTOR_WITHDRAW_RATE_LIMIT_RULE : CONTRIBUTOR_APPLY_RATE_LIMIT_RULE;
  return limiter.consume(hashContributorRateKey(scope, userId, ip), rule);
}
