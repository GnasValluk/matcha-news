import { createHash } from "node:crypto";
import type { RateLimitRule, RateLimitResult, SlidingWindowRateLimiter } from "@/lib/rate-limit";

/** Giới hạn auth theo docs/03-ARCHITECTURE.md §12.1: 10 lượt/phút/IP hash. */
export const AUTH_RATE_LIMIT_RULE: RateLimitRule = { limit: 10, windowMs: 60_000 };

/** Lấy IP từ header proxy (Vercel) — cùng quy ước với `/api/search`. */
export function clientIpFromHeaders(headers: { get(name: string): string | null }): string {
  const forwarded = headers.get("x-forwarded-for");
  const firstForwarded = forwarded?.split(",")[0]?.trim();
  if (firstForwarded) return firstForwarded.slice(0, 128);
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 128);
  return "unknown";
}

/** Băm IP kèm domain prefix — không lưu/không trả IP thô. */
export function hashAuthClientIp(ip: string): string {
  return createHash("sha256").update(`auth:${ip}`).digest("hex").slice(0, 32);
}

export function checkAuthRateLimit(
  limiter: SlidingWindowRateLimiter,
  ip: string,
): RateLimitResult {
  return limiter.consume(hashAuthClientIp(ip), AUTH_RATE_LIMIT_RULE);
}
