import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";
import type { SearchResponse } from "@/lib/search/types";
import {
  SEARCH_DEFAULT_LIMIT as DEFAULT_LIMIT_CONST,
  SEARCH_MAX_LIMIT as MAX_LIMIT_CONST,
  SEARCH_PAGE_LIMIT as PAGE_LIMIT_CONST,
} from "@/features/search/types";
import {
  clampSearchLimit,
  clampSearchOffset,
  decodeSearchCursor,
  editDistance,
  emptySearchResponse,
  encodeSearchCursor,
  firstSearchParam,
  tokenSimilarity,
  tokenizeSearchText,
  buildSearchResponse,
} from "@/features/search/model";
import {
  buildSearchHref,
  parseSearchPageParams,
  parseSearchParams,
} from "@/features/search/params";
import { buildSearchMetadata } from "@/features/search/metadata";
import {
  SEARCH_RATE_LIMIT_RULE,
  clientIpFromRequest,
  createSearchGetHandler,
  hashClientIp,
} from "@/features/search/api";
import { SearchPageView } from "@/features/search/search-page";
import type { SearchCandidateRecord } from "@/features/search/types";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");
const NOW = "2026-12-24T00:00:00Z";

const BASE_ROW: SearchCandidateRecord = {
  id: "post-matcha",
  slug: "ba-phut-cho-mot-tach-matcha",
  title: "[Bài mẫu] Ba phút cho một tách matcha: nghi thức nhỏ buổi sáng",
  dek: "Một tách matcha buổi sáng",
  excerpt: "Nghi thức nhỏ buổi sáng",
  status: "published",
  visibility: "public",
  publishedAt: "2026-12-20T01:00:00Z",
  readingMinutes: 2,
  categorySlug: "doi-song",
  categoryName: "Đời sống",
  authorName: "Ban Biên Tập",
  coverUrl: "/illustrations/cover-doi-song.svg",
  coverAlt: "Ấm trà và tách matcha",
  coverCredit: "Matcha @ News",
  searchText: "matcha news mot tach matcha buoi sang",
  ftsRank: 0,
};

const MAC_ROW: SearchCandidateRecord = {
  ...BASE_ROW,
  id: "post-mac",
  slug: "dat-lai-mac-dinh-cho-dien-thoai",
  title: "[Bài mẫu] Đặt lại mặc định cho điện thoại: danh sách ngắn để bắt đầu",
  dek: "Mặc định ít thông báo hơn",
  excerpt: "Danh sách ngắn để bắt đầu",
  categorySlug: "cong-nghe",
  categoryName: "Công nghệ",
  publishedAt: "2026-12-22T01:00:00Z",
  coverUrl: null,
  coverAlt: null,
  coverCredit: null,
  searchText: "matcha news dat lai mac dinh cho dien thoai",
  ftsRank: 0,
};

const TECH_ROW: SearchCandidateRecord = {
  ...BASE_ROW,
  id: "post-tech",
  slug: "che-do-doc-tap-trung-thoi-quen-cu-duoc-thu-lai",
  title: "[Bài mẫu] Chế độ đọc tập trung: một thói quen cũ đang được thử lại",
  dek: "Khi công nghệ học cách im lặng",
  excerpt: "Thói quen đọc tập trung",
  categorySlug: "cong-nghe",
  categoryName: "Công nghệ",
  publishedAt: "2026-12-18T01:00:00Z",
  coverUrl: null,
  coverAlt: null,
  coverCredit: null,
  searchText: "matcha news che do doc tap trung cong nghe thoi quen",
  ftsRank: 0,
};

const DRAFT_ROW: SearchCandidateRecord = {
  ...BASE_ROW,
  id: "post-draft",
  slug: "nhap-matcha",
  status: "draft",
  title: "Nháp matcha",
  searchText: "matcha news nhap",
};

const PRIVATE_ROW: SearchCandidateRecord = {
  ...BASE_ROW,
  id: "post-private",
  slug: "rieng-matcha",
  visibility: "private",
  title: "Riêng matcha",
  searchText: "matcha news rieng",
};

const FUTURE_ROW: SearchCandidateRecord = {
  ...BASE_ROW,
  id: "post-future",
  slug: "tuong-lai-matcha",
  title: "Tương lai matcha",
  publishedAt: "2030-01-01T00:00:00Z",
  searchText: "matcha news tuong lai",
};

const ROWS = [BASE_ROW, MAC_ROW, TECH_ROW, DRAFT_ROW, PRIVATE_ROW, FUTURE_ROW];

describe("Search model — chuẩn hoá, xếp hạng, lọc, cursor (P2-07)", () => {
  it("matches exact and typo queries: matcha/machta, cong nghe/công nghệ", () => {
    const exact = buildSearchResponse(ROWS, { q: "matcha", limit: 10, now: NOW });
    expect(exact.items[0]?.slug).toBe("ba-phut-cho-mot-tach-matcha");
    expect(exact.total).toBe(3);

    const typo = buildSearchResponse(ROWS, { q: "machta", limit: 10, now: NOW });
    expect(typo.items.map((item) => item.slug)).toEqual(["ba-phut-cho-mot-tach-matcha"]);
    expect(typo.total).toBe(1);

    const noDau = buildSearchResponse(ROWS, { q: "cong nghe", limit: 10, now: NOW });
    const coDau = buildSearchResponse(ROWS, { q: "công nghệ", limit: 10, now: NOW });
    expect(noDau.items.map((item) => item.slug)).toEqual(coDau.items.map((item) => item.slug));
    expect(noDau.items.map((item) => item.slug)).toContain(
      "che-do-doc-tap-trung-thoi-quen-cu-duoc-thu-lai",
    );
    expect(noDau.items.every((item) => item.category.slug === "cong-nghe")).toBe(true);
    expect(noDau.total).toBe(2);

    // "mac" không được kéo bài "matcha" lên trước bài mặc định.
    const mac = buildSearchResponse(ROWS, { q: "mac", limit: 10, now: NOW });
    expect(mac.items[0]?.slug).toBe("dat-lai-mac-dinh-cho-dien-thoai");
    expect(mac.items.map((item) => item.slug)).toEqual(["dat-lai-mac-dinh-cho-dien-thoai"]);
  });

  it("filters drafts, private, scheduled/future and invalid records; applies category filter", () => {
    const res = buildSearchResponse(ROWS, { q: "matcha", limit: 10, now: NOW });
    expect(res.items.map((item) => item.slug)).not.toContain("nhap-matcha");
    expect(res.items.map((item) => item.slug)).not.toContain("rieng-matcha");
    expect(res.items.map((item) => item.slug)).not.toContain("tuong-lai-matcha");

    const filtered = buildSearchResponse(ROWS, {
      q: "matcha",
      category: "cong-nghe",
      limit: 10,
      now: NOW,
    });
    expect(filtered.items.map((item) => item.slug).sort()).toEqual([
      "che-do-doc-tap-trung-thoi-quen-cu-duoc-thu-lai",
      "dat-lai-mac-dinh-cho-dien-thoai",
    ]);

    const unknown = buildSearchResponse(ROWS, {
      q: "matcha",
      category: "khong-ton-tai",
      now: NOW,
    });
    expect(unknown).toEqual(emptySearchResponse());
  });

  it("maps DTO safely and paginates with opaque base64url cursors", () => {
    const first = buildSearchResponse(ROWS, { q: "matcha", limit: 2, now: NOW });
    expect(first.items).toHaveLength(2);
    expect(first.total).toBe(3);
    expect(first.nextCursor).toBeTruthy();
    const offset = decodeSearchCursor(first.nextCursor);
    expect(offset).toBe(2);
    expect(first.nextCursor).not.toContain(String(offset));

    const second = buildSearchResponse(ROWS, { q: "matcha", limit: 2, offset: 2, now: NOW });
    expect(second.items).toHaveLength(1);
    expect(second.nextCursor).toBeNull();
    expect(second.total).toBe(3);

    const item = first.items.find((entry) => entry.slug === "ba-phut-cho-mot-tach-matcha");
    expect(item).toMatchObject({
      slug: "ba-phut-cho-mot-tach-matcha",
      href: "/bai-viet/ba-phut-cho-mot-tach-matcha",
      excerpt: "Một tách matcha buổi sáng",
      category: { slug: "doi-song", name: "Đời sống", href: "/chu-de/doi-song" },
      authorName: "Ban Biên Tập",
      readingMinutes: 2,
    });
    expect(Number.isNaN(Date.parse(item?.publishedAt ?? ""))).toBe(false);
    expect(item?.image).toMatchObject({
      src: "/illustrations/cover-doi-song.svg",
      alt: "Ấm trà và tách matcha",
      credit: "Matcha @ News",
    });

    const mac = buildSearchResponse(ROWS, { q: "mac", now: NOW }).items[0];
    expect(mac?.image).toBeUndefined();
    expect(mac?.category.href).toBe("/chu-de/cong-nghe");

    const blank = buildSearchResponse(
      [
        {
          ...BASE_ROW,
          authorName: "   ",
          excerpt: "",
          dek: "",
          readingMinutes: -4,
          coverUrl: "   ",
          coverAlt: "",
          ftsRank: Number.NaN,
        },
      ],
      { q: "matcha", now: NOW },
    );
    expect(blank.items[0]).toBeDefined();
    expect(blank.items[0]?.authorName).toBeUndefined();
    expect(blank.items[0]?.excerpt).toBe("");
    expect(blank.items[0]?.readingMinutes).toBe(0);
    expect(blank.items[0]?.image).toBeUndefined();
  });

  it("clamps limit/offset and rejects malformed cursors", () => {
    expect(DEFAULT_LIMIT_CONST).toBe(10);
    expect(MAX_LIMIT_CONST).toBe(20);
    expect(PAGE_LIMIT_CONST).toBe(20);
    expect(clampSearchLimit(undefined)).toBe(10);
    expect(clampSearchLimit(0)).toBe(1);
    expect(clampSearchLimit(5)).toBe(5);
    expect(clampSearchLimit(999)).toBe(20);
    expect(clampSearchLimit(Number.NaN)).toBe(10);
    expect(clampSearchOffset(-5)).toBe(0);
    expect(clampSearchOffset(12)).toBe(12);

    expect(decodeSearchCursor(encodeSearchCursor(0))).toBe(0);
    expect(decodeSearchCursor(encodeSearchCursor(42))).toBe(42);
    for (const bad of [
      "",
      "not-a-cursor",
      "!!!",
      Buffer.from("v2:10").toString("base64url"),
      Buffer.from("v1:-1").toString("base64url"),
      Buffer.from("v1:999999").toString("base64url"),
    ]) {
      expect(decodeSearchCursor(bad), bad).toBeNull();
    }

    expect(buildSearchResponse(ROWS, { q: "   ", now: NOW })).toEqual(emptySearchResponse());
    expect(
      buildSearchResponse(ROWS, {
        q: "matcha",
        limit: 1,
        offset: 99,
        now: NOW,
      }).items,
    ).toEqual([]);
  });

  it("computes token utilities deterministically", () => {
    expect(editDistance("machta", "matcha")).toBe(2);
    expect(tokenSimilarity("machta", "matcha")).toBeGreaterThan(0.6);
    expect(tokenSimilarity("machta", "mac")).toBe(0);
    expect(tokenSimilarity("matcha", "matcha")).toBe(1);
    expect(tokenSimilarity("mat", "matcha")).toBeGreaterThan(0.7);
    expect(tokenSimilarity("a", "matcha")).toBeGreaterThan(0);
    expect(tokenizeSearchText("  Công nghệ, Matcha!  ")).toEqual(["cong", "nghe", "matcha"]);
    expect(tokenizeSearchText("***")).toEqual([]);
    expect(firstSearchParam(new URLSearchParams("q=matcha&q=khac"), "q")).toBe("matcha");
    expect(firstSearchParam({ q: ["mot", "hai"] }, "q")).toBe("mot");
    expect(firstSearchParam({}, "q")).toBeUndefined();
  });
});

describe("Search params & metadata", () => {
  it("validates API params strictly and builds page params leniently", () => {
    const cursor = encodeSearchCursor(10);
    const parsed = parseSearchParams(
      new URLSearchParams(`q=+matcha+&category=cong-nghe&limit=5&cursor=${cursor}`),
    );
    expect(parsed).toEqual({
      ok: true,
      value: { q: "matcha", category: "cong-nghe", limit: 5, cursor, offset: 10 },
    });

    const defaults = parseSearchParams(new URLSearchParams("q=matcha"));
    expect(defaults).toEqual({ ok: true, value: { q: "matcha", limit: 10, offset: 0 } });

    const badParams: Array<Record<string, string>> = [
      { q: "x".repeat(101) },
      { q: "matcha", category: "../etc" },
      { q: "matcha", category: "Có Dấu" },
      { q: "matcha", limit: "0" },
      { q: "matcha", limit: "21" },
      { q: "matcha", limit: "abc" },
    ];
    for (const bad of badParams) {
      const result = parseSearchParams(new URLSearchParams(bad));
      expect(result.ok, JSON.stringify(bad)).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("INVALID_QUERY");
    }
    const badCursor = parseSearchParams(new URLSearchParams("q=matcha&cursor=xyz"));
    expect(badCursor.ok).toBe(false);
    if (!badCursor.ok) expect(badCursor.error.code).toBe("INVALID_CURSOR");

    const page = parseSearchPageParams(
      new URLSearchParams({
        q: "  " + "a".repeat(140),
        category: "Bad Slug",
        cursor: "that-bad",
      }),
    );
    expect(page.q).toHaveLength(100);
    expect(page.category).toBeUndefined();
    expect(page.cursor).toBeUndefined();
    expect(page.offset).toBe(0);
    expect(page.limit).toBe(20);

    const pageOk = parseSearchPageParams({
      q: ["cong nghe", "bo qua"],
      category: "cong-nghe",
      cursor: encodeSearchCursor(20),
    });
    expect(pageOk).toMatchObject({ q: "cong nghe", category: "cong-nghe", offset: 20 });
    expect(buildSearchHref({ q: "matcha", category: "doi-song" })).toBe(
      "/tim-kiem?q=matcha&category=doi-song",
    );
    expect(buildSearchHref()).toBe("/tim-kiem");
    expect(buildSearchHref({ q: "  " })).toBe("/tim-kiem");
  });

  it("builds noindex metadata: follow on production, nofollow elsewhere, self canonical", () => {
    const prod = buildSearchMetadata({
      q: "matcha",
      category: "doi-song",
      siteUrl: "https://matchanews.example/",
      siteIndexable: true,
    });
    expect(prod.title).toContain("matcha");
    expect(prod.title).toContain("Đời sống");
    expect(prod.description).toContain("matcha");
    expect(prod.alternates?.canonical).toBe(
      "https://matchanews.example/tim-kiem?q=matcha&category=doi-song",
    );
    expect(prod.robots).toMatchObject({ index: false, follow: true });
    expect(prod.openGraph?.url).toBe(prod.alternates?.canonical);
    expect(prod.twitter).toBeDefined();
    expect(JSON.stringify(prod)).not.toContain("cursor");

    const dev = buildSearchMetadata({
      q: "",
      siteUrl: "http://localhost:3000",
      siteIndexable: false,
    });
    expect(dev.robots).toMatchObject({ index: false, follow: false });
    expect(dev.title).toBe("Tìm kiếm bài viết");
    expect(dev.description).toContain("không dấu");
    expect(dev.alternates?.canonical).toBe("http://localhost:3000/tim-kiem");
  });
});

describe("Search API handler — Zod, rate limit, cache, lỗi an toàn (P2-07)", () => {
  const okResult: SearchResponse = {
    items: [
      {
        id: "post-matcha",
        slug: "ba-phut-cho-mot-tach-matcha",
        title: "Ba phút cho một tách matcha",
        excerpt: "Nghi thức nhỏ",
        href: "/bai-viet/ba-phut-cho-mot-tach-matcha",
        category: { slug: "doi-song", name: "Đời sống", href: "/chu-de/doi-song" },
        publishedAt: "2026-12-20T01:00:00.000Z",
        readingMinutes: 2,
      },
    ],
    nextCursor: encodeSearchCursor(10),
    total: 11,
  };

  it("returns { items, nextCursor, total } with cache + rate headers and forwards decoded cursor", async () => {
    const captured: unknown[] = [];
    const handler = createSearchGetHandler({
      rateLimiter: new SlidingWindowRateLimiter(),
      search: async (input) => {
        captured.push(input);
        return okResult;
      },
    });
    const cursor = encodeSearchCursor(10);
    const request = new Request(
      `https://matchanews.example/api/search?q=matcha&category=doi-song&limit=5&cursor=${cursor}`,
      { headers: { "x-forwarded-for": "203.0.113.5, 10.0.0.1" } },
    );
    const response = await handler(request);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(okResult);
    expect(captured).toEqual([{ q: "matcha", category: "doi-song", limit: 5, offset: 10 }]);
    expect(response.headers.get("cache-control")).toContain("s-maxage=60");
    expect(response.headers.get("x-ratelimit-limit")).toBe("30");
    expect(response.headers.get("x-ratelimit-remaining")).toBe("29");
  });

  it("rejects invalid query/cursor with 400 and never leaks error details", async () => {
    const handler = createSearchGetHandler({
      rateLimiter: new SlidingWindowRateLimiter(),
      search: async () => {
        throw new Error("postgres://user:secret@example.invalid/db boom");
      },
    });
    const invalid = await handler(new Request("https://matchanews.example/api/search?limit=99"));
    expect(invalid.status).toBe(400);
    expect(invalid.headers.get("cache-control")).toBe("no-store");
    const invalidBody = (await invalid.json()) as { error: { code: string; message: string } };
    expect(invalidBody.error.code).toBe("INVALID_QUERY");
    expect(invalidBody.error.message).toContain("Giới hạn");

    const badCursor = await handler(
      new Request("https://matchanews.example/api/search?q=matcha&cursor=bad"),
    );
    expect(badCursor.status).toBe(400);
    expect(((await badCursor.json()) as { error: { code: string } }).error.code).toBe(
      "INVALID_CURSOR",
    );

    const failing = await handler(new Request("https://matchanews.example/api/search?q=matcha"));
    expect(failing.status).toBe(500);
    const failingText = await failing.text();
    expect(failingText).not.toContain("secret");
    expect(failingText).not.toContain("postgres://");
    expect(failingText).not.toContain("boom");
    expect(JSON.parse(failingText)).toEqual({
      error: {
        code: "INTERNAL_ERROR",
        message: "Không thể tìm kiếm lúc này. Vui lòng thử lại sau.",
      },
    });
  });

  it("rate limits 30 requests/minute per hashed IP and returns Retry-After", async () => {
    expect(SEARCH_RATE_LIMIT_RULE).toEqual({ limit: 30, windowMs: 60_000 });
    const limiter = new SlidingWindowRateLimiter();
    const handler = createSearchGetHandler({
      rateLimiter: limiter,
      search: async () => emptySearchResponse(),
    });
    const makeRequest = (ip: string) =>
      new Request("https://matchanews.example/api/search?q=matcha", {
        headers: { "x-forwarded-for": ip },
      });

    expect(hashClientIp("203.0.113.5")).toMatch(/^[a-f0-9]{32}$/);
    expect(hashClientIp("203.0.113.5")).not.toContain("203.0.113.5");
    expect(hashClientIp("203.0.113.5")).toBe(hashClientIp("203.0.113.5"));
    expect(clientIpFromRequest(makeRequest("203.0.113.5, 10.0.0.1"))).toBe("203.0.113.5");

    for (let i = 0; i < 30; i += 1) {
      const res = await handler(makeRequest("203.0.113.9"));
      expect(res.status, `request ${i + 1}`).toBe(200);
    }
    const limited = await handler(makeRequest("203.0.113.9"));
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThanOrEqual(1);
    const limitedBody = (await limited.json()) as { error: { code: string; message: string } };
    expect(limitedBody.error.code).toBe("RATE_LIMITED");
    expect(limitedBody.error.message).toContain("thử lại");

    // IP khác có hạn mức riêng.
    const otherIp = await handler(makeRequest("198.51.100.7"));
    expect(otherIp.status).toBe(200);
  });
});

describe("Search data loader — cache 60s & fallback thiếu env/DB (P2-07)", () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock("next/cache");
    vi.doUnmock("@/db");
    vi.restoreAllMocks();
  });

  it("configures 60s cache tags and returns empty results without leaking errors", async () => {
    vi.resetModules();
    const captured: Array<{ key: unknown; options: { revalidate?: number; tags?: string[] } }> = [];
    vi.doMock("next/cache", () => ({
      unstable_cache: (
        fn: () => Promise<unknown>,
        key: unknown,
        options: { revalidate?: number; tags?: string[] },
      ) => {
        captured.push({ key, options });
        return fn;
      },
    }));
    let getDbCalls = 0;
    vi.doMock("@/db", () => ({
      getDb: () => {
        getDbCalls += 1;
        throw new Error("postgres://user:secret@example.invalid/db");
      },
    }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const queries = await import("@/features/search/queries");
    expect(queries.SEARCH_REVALIDATE_SECONDS).toBe(60);
    expect([...queries.SEARCH_CACHE_TAGS]).toEqual(["posts"]);
    expect(queries.SEARCH_TRENDING_REVALIDATE_SECONDS).toBe(300);

    // Query rỗng/không có ký tự chữ số không đụng DB.
    expect(await queries.searchPublishedPosts({ q: "   " })).toEqual(emptySearchResponse());
    expect(await queries.searchPublishedPosts({ q: "***" })).toEqual(emptySearchResponse());
    expect(getDbCalls).toBe(0);

    expect(await queries.searchPublishedPosts({ q: "matcha" })).toEqual(emptySearchResponse());
    expect(getDbCalls).toBe(1);
    expect(await queries.getSearchTrendingSuggestions()).toEqual([]);
    expect(getDbCalls).toBe(2);

    expect(captured).toHaveLength(2);
    expect(captured[0]?.options).toEqual({
      revalidate: 60,
      tags: ["posts"],
    });
    expect(captured[0]?.key).toEqual(["search-results-v1"]);
    expect(captured[1]?.options).toEqual({
      revalidate: 300,
      tags: ["posts", "trending", "home"],
    });

    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("data source unavailable");
    expect(logged).toContain("trending suggestions unavailable");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });

  it("keeps source contracts for SQL normalisation and public filters", () => {
    const source = read("src", "features", "search", "queries.ts");
    expect(source).toContain("unstable_cache");
    expect(source).toContain("revalidate: SEARCH_REVALIDATE_SECONDS");
    expect(source).toContain("to_tsvector('simple'");
    expect(source).toContain("to_tsquery('simple'");
    expect(source).toContain("extensions.word_similarity");
    expect(source).toContain('eq(posts.status, "published")');
    expect(source).toContain('eq(posts.visibility, "public")');
    expect(source).toContain("published_at");
    expect(source).toContain("NFD");
    expect(source).not.toMatch(/console\.error\([^)]*,\s*error\s*\)/);
  });
});

describe("Search page view & client contracts", () => {
  const baseData = {
    query: "",
    category: "",
    hasSearched: false,
    result: emptySearchResponse(),
  };

  it("renders the /tim-kiem shell: GET form, 5 categories, empty state, no JSON-LD", () => {
    const html = renderToStaticMarkup(
      <SearchPageView
        data={baseData}
        siteUrl="https://matchanews.example"
        today="2026-12-22T03:11:40Z"
      />,
    );
    expect(html).toContain('id="main-content"');
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain('action="/tim-kiem"');
    expect(html).toContain('method="get"');
    expect(html).toContain('name="q"');
    expect(html).toContain('name="category"');
    for (const slug of ["thoi-cuoc", "van-hoa-nghe-thuat", "cong-nghe", "doi-song", "goc-nhin"]) {
      expect(html).toContain(`value="${slug}"`);
    }
    expect(html).toContain("search-empty");
    expect(html).toContain("Bắt đầu từ một từ khoá");
    expect(html).not.toContain("application/ld+json");
    expect(html).not.toContain("Tìm thấy");
  });

  it("renders results, active category, count status, cursor links and no-result state", () => {
    const item = {
      id: "post-matcha",
      slug: "ba-phut-cho-mot-tach-matcha",
      title: "Ba phút cho một tách matcha",
      excerpt: "Nghi thức nhỏ buổi sáng",
      href: "/bai-viet/ba-phut-cho-mot-tach-matcha",
      category: { slug: "doi-song", name: "Đời sống", href: "/chu-de/doi-song" },
      authorName: "Ban Biên Tập",
      publishedAt: "2026-12-20T01:00:00.000Z",
      readingMinutes: 2,
    };
    const html = renderToStaticMarkup(
      <SearchPageView
        data={{
          query: "matcha",
          category: "doi-song",
          categoryName: "Đời sống",
          hasSearched: true,
          result: { items: [item], nextCursor: encodeSearchCursor(20), total: 21 },
        }}
        siteUrl="https://matchanews.example"
        today="2026-12-22T03:11:40Z"
      />,
    );
    expect(html).toContain("Ba phút cho một tách matcha");
    expect(html).toContain('href="/bai-viet/ba-phut-cho-mot-tach-matcha"');
    expect(html).toContain("Tìm thấy 21 bài viết trong chuyên mục Đời sống.");
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Trang kết quả sau");
    expect(html).toContain("cursor=");
    expect(html).toContain('rel="next"');
    expect(html).toContain('value="matcha"');
    expect(html).toContain('value="doi-song" selected');
    expect(html).not.toContain("application/ld+json");

    const empty = renderToStaticMarkup(
      <SearchPageView
        data={{
          query: "khong-co",
          category: "doi-song",
          categoryName: "Đời sống",
          hasSearched: true,
          cursor: encodeSearchCursor(20),
          result: { items: [], nextCursor: null, total: 0 },
        }}
        siteUrl="https://matchanews.example"
        today="2026-12-22T03:11:40Z"
      />,
    );
    expect(empty).toContain("Không tìm thấy bài viết nào phù hợp.");
    expect(empty).toContain("Chưa tìm thấy bài phù hợp");
    expect(empty).toContain("Về trang kết quả đầu");
    expect(empty).toContain("search-empty");
    expect(empty).not.toContain("application/ld+json");
  });

  it("wires debounce 200ms, abort, loading/status aria-live, lazy dialog and no lab fetch", () => {
    const dialog = read("src", "components", "editorial", "search-dialog.tsx");
    expect(dialog).toContain("SEARCH_DEBOUNCE_MS = 200");
    expect(dialog).toContain("window.setTimeout");
    expect(dialog).toContain("window.clearTimeout");
    expect(dialog).toContain("AbortController");
    expect(dialog).toContain("controller.abort()");
    expect(dialog).toContain("isSearchResponse(payload)");
    expect(dialog).toContain('searchEndpoint = "/api/search"');
    expect(dialog).toContain('role="status" aria-live="polite"');
    expect(dialog).toContain("Đang tìm kiếm…");
    expect(dialog).toContain('aria-label="Kết quả tìm kiếm"');
    expect(dialog).toContain("aria-busy={loading || undefined}");
    expect(dialog).not.toContain("dangerouslySetInnerHTML");

    const masthead = read("src", "components", "editorial", "masthead.tsx");
    expect(masthead).toContain("dynamic(");
    expect(masthead).toContain('import("./search-dialog")');
    expect(masthead).toContain("ssr: false");
    expect(masthead).toContain("searchMounted");
    expect(masthead).toContain("event.metaKey || event.ctrlKey");

    const lab = read("src", "app", "lab", "_components", "editorial-interactive.tsx");
    expect(lab).toContain("searchEndpoint={null}");
    expect(lab).not.toMatch(/\bfetch\(/);

    const page = read("src", "app", "tim-kiem", "page.tsx");
    expect(page).toContain('export const dynamic = "force-dynamic"');
    expect(page).toContain("getSearchTrendingSuggestions");
    expect(page).toContain("searchPublishedPosts");
    expect(page).toContain("parseSearchPageParams");
    expect(page).not.toContain("JsonLd");

    const route = read("src", "app", "api", "search", "route.ts");
    expect(route).toContain("handleSearchGet");
    expect(route).toContain("export function GET");

    const home = read("src", "features", "home", "home-page.tsx");
    expect(home).toContain("searchTrending");
  });
});
