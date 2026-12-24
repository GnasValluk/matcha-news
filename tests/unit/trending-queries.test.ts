import { afterEach, describe, expect, it, vi } from "vitest";

interface CacheOptions {
  revalidate?: number;
  tags?: string[];
}

describe("Trending data loader — fallback an toàn, cache & route (P2-08)", () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock("next/cache");
    vi.doUnmock("@/db");
    vi.doUnmock("@/features/trending/snapshot-source");
    vi.restoreAllMocks();
  });

  it("DB/env lỗi: trả empty data an toàn, gắn tag trending/posts + revalidate 600 và không log secret", async () => {
    vi.resetModules();
    const captured: CacheOptions[] = [];
    vi.doMock("next/cache", () => ({
      unstable_cache: (fn: () => Promise<unknown>, _key: unknown, options: CacheOptions) => {
        captured.push(options);
        return fn;
      },
    }));
    vi.doMock("@/db", () => ({
      getDb: () => {
        throw new Error("postgres://user:secret@example.invalid/db");
      },
    }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const queries = await import("@/features/trending/queries");
    const data = await queries.getTrendingPageData();

    expect(data.dataAvailable).toBe(false);
    expect(data.hasLiveRanking).toBe(false);
    expect(data.editorialPicks).toEqual([]);
    expect(data.ranges["24h"]).toEqual({ isFallback: true, items: [] });
    expect(data.ranges["7d"]).toEqual({ isFallback: true, items: [] });
    expect(data.ranges["30d"]).toEqual({ isFallback: true, items: [] });

    expect(captured).toEqual([
      {
        revalidate: queries.TRENDING_REVALIDATE_SECONDS,
        tags: [...queries.TRENDING_CACHE_TAGS],
      },
    ]);
    expect(queries.TRENDING_REVALIDATE_SECONDS).toBe(600);
    expect([...queries.TRENDING_CACHE_TAGS]).toEqual(["trending", "posts"]);

    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[trending]");
    expect(logged).toContain("data source unavailable");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });

  it("có DB nhưng chưa có snapshot P4: dựng fallback biên tập từ bài published public", async () => {
    vi.resetModules();
    const rows = [
      {
        id: "p1",
        slug: "bai-mot",
        title: "Bài biên tập một",
        dek: "Dek một",
        excerpt: "Trích một",
        status: "published",
        visibility: "public",
        publishedAt: new Date("2026-12-20T01:00:00.000Z"),
        readingMinutes: 4,
        editorialRank: 1,
        isTrendEligible: false,
        categorySlug: "doi-song",
        categoryName: "Đời sống",
        authorName: "Ban Biên tập",
      },
    ];
    const chain = {
      from: () => chain,
      innerJoin: () => chain,
      leftJoin: () => chain,
      where: () => chain,
      orderBy: () => chain,
      limit: async () => rows,
    };
    vi.doMock("next/cache", () => ({
      unstable_cache: (fn: () => Promise<unknown>) => fn,
    }));
    vi.doMock("@/db", () => ({
      getDb: () => ({ select: () => chain }),
    }));

    const queries = await import("@/features/trending/queries");
    const data = await queries.getTrendingPageData();
    expect(data.dataAvailable).toBe(true);
    expect(data.hasLiveRanking).toBe(false);
    expect(data.ranges["24h"].isFallback).toBe(true);
    expect(data.ranges["24h"].items.map((item) => item.id)).toEqual(["p1"]);
    expect(data.ranges["7d"].items[0]).toMatchObject({
      title: "Bài biên tập một",
      href: "/bai-viet/bai-mot",
      category: { name: "Đời sống", href: "/chu-de/doi-song" },
    });
  });

  it("nguồn snapshot lỗi: vẫn dùng fallback biên tập và chỉ log tên lỗi", async () => {
    vi.resetModules();
    const rows = [
      {
        id: "p2",
        slug: "bai-hai",
        title: "Bài biên tập hai",
        dek: "Dek hai",
        excerpt: "Trích hai",
        status: "published",
        visibility: "public",
        publishedAt: new Date("2026-12-19T01:00:00.000Z"),
        readingMinutes: 5,
        editorialRank: 2,
        isTrendEligible: false,
        categorySlug: "cong-nghe",
        categoryName: "Công nghệ",
        authorName: null,
      },
    ];
    const chain = {
      from: () => chain,
      innerJoin: () => chain,
      leftJoin: () => chain,
      where: () => chain,
      orderBy: () => chain,
      limit: async () => rows,
    };
    vi.doMock("next/cache", () => ({
      unstable_cache: (fn: () => Promise<unknown>) => fn,
    }));
    vi.doMock("@/db", () => ({
      getDb: () => ({ select: () => chain }),
    }));
    vi.doMock("@/features/trending/snapshot-source", () => ({
      EMPTY_TRENDING_SNAPSHOTS: { current: [], previous: [] },
      loadTrendingSnapshots: async () => {
        throw new Error("redis://user:secret@example.invalid");
      },
    }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const queries = await import("@/features/trending/queries");
    const data = await queries.getTrendingPageData();
    expect(data.dataAvailable).toBe(true);
    expect(data.ranges["7d"].items[0]?.href).toBe("/bai-viet/bai-hai");

    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("snapshot source unavailable");
    expect(logged).toContain("Error");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("redis://");
  });
});

describe("/xu-huong route — metadata & SSR (P2-08)", () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock("@/lib/env");
    vi.doUnmock("@/features/trending/queries");
    vi.restoreAllMocks();
  });

  it("route dùng revalidate 600, generateMetadata theo môi trường và render view với dữ liệu loader", async () => {
    vi.resetModules();
    const state = {
      env: "production" as "production" | "development",
      calls: 0,
    };
    vi.doMock("@/lib/env", () => ({
      getClientEnv: () => ({
        NEXT_PUBLIC_SITE_URL: "https://matchanews.example/",
        NEXT_PUBLIC_SITE_ENV: state.env,
      }),
    }));
    vi.doMock("@/features/trending/queries", () => ({
      getTrendingPageData: async () => {
        state.calls += 1;
        return {
          ranges: {
            "24h": { isFallback: true, items: [] },
            "7d": { isFallback: true, items: [] },
            "30d": { isFallback: true, items: [] },
          },
          editorialPicks: [],
          hasLiveRanking: false,
          dataAvailable: true,
        };
      },
    }));

    const pageModule = await import("@/app/xu-huong/page");
    expect(pageModule.revalidate).toBe(600);

    const meta = await pageModule.generateMetadata();
    expect(meta.title).toBe("Đang được nhắc nhiều");
    expect(meta.alternates?.canonical).toBe("https://matchanews.example/xu-huong");
    expect(meta.robots).toBe(
      "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    );

    const { renderToStaticMarkup } = await import("react-dom/server");
    const html = renderToStaticMarkup(await pageModule.default());
    expect(state.calls).toBe(1);
    expect(html).toContain("Chưa đủ dữ liệu để xếp hạng");
    expect(html).toContain("matchi-scene-search-empty.svg");
    expect(html).not.toContain("application/ld+json");

    state.env = "development";
    const stagingMeta = await pageModule.generateMetadata();
    expect(stagingMeta.robots).toBe("noindex, nofollow");
  });
});
