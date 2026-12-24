/**
 * Handler GET `/api/search` (P2-07): validate Zod, rate limit 30 req/phút theo
 * hash IP, cache phản hồi 60 giây cho cùng truy vấn.
 *
 * Thành công: `{ items, nextCursor, total }`.
 * Lỗi: `{ error: { code, message } }` — không lộ stack/chi tiết DB.
 */
import { createHash } from "node:crypto";
import { SlidingWindowRateLimiter, type RateLimitRule } from "@/lib/rate-limit";
import type { SearchResponse } from "@/lib/search/types";
import { parseSearchParams } from "./params";
import { searchPublishedPosts } from "./queries";

export const SEARCH_RATE_LIMIT_RULE: RateLimitRule = { limit: 30, windowMs: 60_000 };
export const SEARCH_CACHE_CONTROL = "public, max-age=0, s-maxage=60, stale-while-revalidate=60";

const defaultSearchRateLimiter = new SlidingWindowRateLimiter();

export interface SearchHandlerInput {
  q: string;
  category: string | null;
  limit: number;
  offset: number;
}

export interface SearchHandlerDeps {
  search?: (input: SearchHandlerInput) => Promise<SearchResponse>;
  rateLimiter?: SlidingWindowRateLimiter;
}

/** IP lấy từ header proxy (Vercel) rồi băm SHA-256 — không lưu/trả IP thô. */
export function clientIpFromRequest(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const firstForwarded = forwarded?.split(",")[0]?.trim();
  if (firstForwarded) return firstForwarded.slice(0, 128);
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 128);
  return "unknown";
}

export function hashClientIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

type HeaderMap = Record<string, string>;

function jsonResponse(body: unknown, status: number, headers: HeaderMap): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...headers,
    },
  });
}

function errorResponse(
  status: number,
  code: string,
  message: string,
  headers: HeaderMap = {},
): Response {
  return jsonResponse({ error: { code, message } }, status, {
    "cache-control": "no-store",
    ...headers,
  });
}

export function createSearchGetHandler(
  deps: SearchHandlerDeps = {},
): (request: Request) => Promise<Response> {
  const search = deps.search ?? ((input: SearchHandlerInput) => searchPublishedPosts(input));
  const rateLimiter = deps.rateLimiter ?? defaultSearchRateLimiter;

  return async function handleSearchGet(request: Request): Promise<Response> {
    const ipHash = hashClientIp(clientIpFromRequest(request));
    const rate = rateLimiter.consume(`search:${ipHash}`, SEARCH_RATE_LIMIT_RULE);
    const rateHeaders: HeaderMap = {
      "X-RateLimit-Limit": String(rate.limit),
      "X-RateLimit-Remaining": String(rate.remaining),
      "X-RateLimit-Reset": String(Math.ceil(rate.resetAt / 1000)),
    };

    if (!rate.allowed) {
      const retryAfterSeconds = Math.max(1, Math.ceil(rate.retryAfterMs / 1000));
      return errorResponse(
        429,
        "RATE_LIMITED",
        "Bạn thao tác hơi nhanh. Vui lòng thử lại sau ít phút.",
        { ...rateHeaders, "Retry-After": String(retryAfterSeconds) },
      );
    }

    let url: URL;
    try {
      url = new URL(request.url);
    } catch {
      return errorResponse(400, "INVALID_QUERY", "Yêu cầu không hợp lệ.", rateHeaders);
    }

    const parsed = parseSearchParams(url.searchParams);
    if (!parsed.ok) {
      return errorResponse(400, parsed.error.code, parsed.error.message, rateHeaders);
    }

    const { q, category, limit, offset } = parsed.value;
    try {
      const result = await search({ q, category: category ?? null, limit, offset });
      return jsonResponse(result, 200, {
        "cache-control": SEARCH_CACHE_CONTROL,
        ...rateHeaders,
      });
    } catch {
      return errorResponse(
        500,
        "INTERNAL_ERROR",
        "Không thể tìm kiếm lúc này. Vui lòng thử lại sau.",
        rateHeaders,
      );
    }
  };
}

export const GET = createSearchGetHandler();
