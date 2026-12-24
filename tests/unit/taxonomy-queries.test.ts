import { afterEach, describe, expect, it, vi } from "vitest";

interface CacheOptions {
  revalidate?: number;
  tags?: string[];
}

describe("Taxonomy data loader — fallback an toàn khi thiếu env/DB (P2-06)", () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock("next/cache");
    vi.doUnmock("@/db");
    vi.restoreAllMocks();
  });

  it("slug sai không đụng DB; DB lỗi trả null/rỗng an toàn, gắn tag/revalidate và không log secret", async () => {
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

    const queries = await import("@/features/taxonomy/queries");

    for (const invalid of ["Slug Không Hợp Lệ", "../etc/passwd", "", "a_b", "-abc"]) {
      expect(await queries.getCategoryPage(invalid), invalid).toBeNull();
      expect(await queries.getTagPage(invalid), invalid).toBeNull();
      expect(await queries.getAuthorPage(invalid), invalid).toBeNull();
    }
    expect(getDbCalls).toBe(0);

    expect(await queries.getCategoryPage("cong-nghe")).toBeNull();
    expect(getDbCalls).toBe(1);
    expect(await queries.getTagPage("matcha")).toBeNull();
    expect(getDbCalls).toBe(2);
    expect(await queries.getAuthorPage("bien-tap-vien-mau")).toBeNull();
    expect(getDbCalls).toBe(3);

    // Kể cả có ?page= thì trang không tồn tại/DB lỗi vẫn null, không ném lỗi.
    expect(await queries.getCategoryPage("doi-song", 2)).toBeNull();

    expect(await queries.getCategorySlugs()).toEqual([]);
    expect(await queries.getTagSlugs()).toEqual([]);
    expect(await queries.getAuthorSlugs()).toEqual([]);
    expect(getDbCalls).toBe(7);

    expect(queries.TAXONOMY_REVALIDATE_SECONDS).toBe(300);
    expect([...queries.TAXONOMY_BASE_CACHE_TAGS]).toEqual(["posts", "sitemap"]);
    expect(queries.buildCategoryCacheTags("cong-nghe")).toEqual([
      "posts",
      "sitemap",
      "category:cong-nghe",
    ]);
    expect(queries.buildTagCacheTags("matcha")).toEqual(["posts", "sitemap", "tag:matcha"]);
    expect(queries.buildAuthorCacheTags("bien-tap-vien-mau")).toEqual([
      "posts",
      "sitemap",
      "author:bien-tap-vien-mau",
    ]);

    expect(captured.length).toBeGreaterThanOrEqual(4);
    expect(captured.every((entry) => entry.options.revalidate === 300)).toBe(true);
    expect(captured.every((entry) => entry.options.tags?.includes("posts"))).toBe(true);
    expect(captured.every((entry) => entry.options.tags?.includes("sitemap"))).toBe(true);

    const keys = captured.map((entry) => (Array.isArray(entry.key) ? entry.key[0] : null));
    expect(keys).toContain("taxonomy-category-v1");
    expect(keys).toContain("taxonomy-tag-v1");
    expect(keys).toContain("taxonomy-author-v1");
    const tags = captured.flatMap((entry) => entry.options.tags ?? []);
    expect(tags).toContain("category:cong-nghe");
    expect(tags).toContain("tag:matcha");
    expect(tags).toContain("author:bien-tap-vien-mau");
    expect(tags).toContain("category:doi-song");

    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("data source unavailable");
    expect(logged).toContain("slug list unavailable");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
    expect(logged).toContain("Error");
    expect(logged).toContain("category");
    expect(logged).toContain("tag");
    expect(logged).toContain("author");
  });
});
