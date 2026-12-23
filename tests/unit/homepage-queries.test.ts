import { afterEach, describe, expect, it, vi } from "vitest";

interface CacheOptions {
  revalidate?: number;
  tags?: string[];
}

describe("Home data loader — fallback an toàn khi thiếu env/DB (P2-04)", () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock("next/cache");
    vi.doUnmock("@/db");
    vi.restoreAllMocks();
  });

  it("trả empty data, gắn tag/revalidate cache và không log nội dung lỗi có thể chứa secret", async () => {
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

    const queries = await import("@/features/home/queries");
    const data = await queries.getHomePageData();

    expect(data.dataAvailable).toBe(false);
    expect(data.hero).toBeNull();
    expect(data.editorialPicks).toEqual([]);
    expect(data.latest).toEqual([]);
    expect(data.trending.ranges["7d"]).toEqual([]);
    expect(data.topics).toHaveLength(5);
    expect(data.topics.every((topic) => topic.postCount === 0)).toBe(true);

    expect(captured).toEqual([
      { revalidate: queries.HOME_REVALIDATE_SECONDS, tags: [...queries.HOME_CACHE_TAGS] },
    ]);
    expect(queries.HOME_REVALIDATE_SECONDS).toBe(300);
    expect([...queries.HOME_CACHE_TAGS]).toEqual(["home", "posts", "trending"]);

    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("data source unavailable");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });
});
