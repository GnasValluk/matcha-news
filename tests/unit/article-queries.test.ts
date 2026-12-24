import { afterEach, describe, expect, it, vi } from "vitest";

interface CacheOptions {
  revalidate?: number;
  tags?: string[];
}

describe("Article data loader — fallback an toàn khi thiếu env/DB (P2-05)", () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock("next/cache");
    vi.doUnmock("@/db");
    vi.restoreAllMocks();
  });

  it("trả null/rỗng an toàn, gắn tag/revalidate cache và không log nội dung lỗi có thể chứa secret", async () => {
    vi.resetModules();
    const captured: Array<{ key: unknown; options: CacheOptions }> = [];
    vi.doMock("next/cache", () => ({
      unstable_cache: (fn: () => Promise<unknown>, key: unknown, options: CacheOptions) => {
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

    const queries = await import("@/features/article/queries");

    // Slug sai định dạng: thoát sớm, không đụng DB.
    expect(await queries.getArticleBySlug("Slug Không Hợp Lệ")).toBeNull();
    expect(await queries.getArticleBySlug("../etc/passwd")).toBeNull();
    expect(getDbCalls).toBe(0);

    // Slug hợp lệ nhưng DB lỗi: trả null an toàn.
    expect(await queries.getArticleBySlug("bai-mau-matcha")).toBeNull();
    expect(getDbCalls).toBe(1);

    // Danh sách slug cho generateStaticParams: rỗng thay vì làm sập build.
    expect(await queries.getPublishedArticleSlugs()).toEqual([]);
    expect(getDbCalls).toBe(2);

    expect(queries.ARTICLE_REVALIDATE_SECONDS).toBe(300);
    expect([...queries.ARTICLE_BASE_CACHE_TAGS]).toEqual(["posts", "sitemap"]);
    expect(queries.buildArticleCacheTags("abc-123")).toEqual(["posts", "sitemap", "post:abc-123"]);
    expect(queries.isValidArticleSlug("bai-viet-mau-2026")).toBe(true);
    expect(queries.isValidArticleSlug("Bai-Viet")).toBe(false);
    expect(captured.some((entry) => entry.options.revalidate === 300)).toBe(true);
    expect(captured.every((entry) => entry.options.tags?.includes("posts"))).toBe(true);
    expect(captured.every((entry) => entry.options.tags?.includes("sitemap"))).toBe(true);
    expect(
      captured.some((entry) => Array.isArray(entry.key) && entry.key[0] === "article-id-v1"),
    ).toBe(true);

    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("data source unavailable");
    expect(logged).toContain("slug list unavailable");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
    expect(logged).toContain("Error");
  });
});
