import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const TABLE_NAME_SYMBOL = Symbol.for("drizzle:Name");

function tableName(table: unknown): string {
  if (!table || typeof table !== "object") return "";
  const name = (table as Record<symbol, unknown>)[TABLE_NAME_SYMBOL];
  return typeof name === "string" ? name : "";
}

interface CacheOptions {
  revalidate?: number;
  tags?: string[];
}

interface CacheCapture extends CacheOptions {
  key: string;
}

interface QueryState {
  fromTable: string;
  joins: string[];
  limit: number | null;
  groupByCount: number;
  orderByCount: number;
  whereCalled: boolean;
}

type Resolver = (state: QueryState) => unknown[];

function createDb(resolver: Resolver) {
  return {
    select: () => {
      const state: QueryState = {
        fromTable: "",
        joins: [],
        limit: null,
        groupByCount: 0,
        orderByCount: 0,
        whereCalled: false,
      };
      const chain = {
        from(table: unknown) {
          state.fromTable = tableName(table);
          return chain;
        },
        leftJoin(table: unknown) {
          state.joins.push(tableName(table));
          return chain;
        },
        innerJoin(table: unknown) {
          state.joins.push(tableName(table));
          return chain;
        },
        where() {
          state.whereCalled = true;
          return chain;
        },
        groupBy() {
          state.groupByCount += 1;
          return chain;
        },
        orderBy() {
          state.orderByCount += 1;
          return chain;
        },
        limit(n: number) {
          state.limit = n;
          return Promise.resolve(resolver(state));
        },
        then(resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) {
          return Promise.resolve(resolver(state)).then(resolve, reject);
        },
      };
      return chain;
    },
  };
}

interface LoadOptions {
  resolver?: Resolver;
  dbFactory?: () => unknown;
}

async function loadQueries(options: LoadOptions = {}) {
  const captured: CacheCapture[] = [];
  vi.resetModules();
  vi.doMock("next/cache", () => ({
    unstable_cache: (fn: () => Promise<unknown>, keyParts: string[], opts: CacheOptions) => {
      captured.push({ key: keyParts[0] ?? "", ...opts });
      return fn;
    },
  }));
  vi.doMock("@/db", () => ({
    getDb:
      options.dbFactory ??
      (() => createDb(options.resolver ?? (() => []))),
  }));
  const queries = await import("@/features/seo/queries");
  return { queries, captured };
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("next/cache");
  vi.doUnmock("@/db");
  vi.restoreAllMocks();
});

describe("SEO queries — cache tags & revalidate (P2-10, docs/03 §5.2)", () => {
  it("sitemap 300s tag sitemap+posts; feed 300s tag feed+posts; llms 3600s tag llms+posts+pages", async () => {
    const { queries, captured } = await loadQueries();

    expect(queries.SEO_SITEMAP_REVALIDATE_SECONDS).toBe(300);
    expect(queries.SEO_FEED_REVALIDATE_SECONDS).toBe(300);
    expect(queries.SEO_LLMS_REVALIDATE_SECONDS).toBe(3600);
    expect([...queries.SEO_SITEMAP_CACHE_TAGS]).toEqual(["sitemap", "posts"]);
    expect([...queries.SEO_FEED_CACHE_TAGS]).toEqual(["feed", "posts"]);
    expect([...queries.SEO_LLMS_CACHE_TAGS]).toEqual(["llms", "posts", "pages"]);
    expect(queries.SITEMAP_URL_LIMIT).toBe(50_000);
    expect(queries.FEED_ITEM_LIMIT).toBe(50);
    expect(queries.NEWS_SITEMAP_LIMIT).toBe(1_000);
    expect(queries.NEWS_WINDOW_HOURS).toBe(48);
    expect([...queries.NEWS_ARTICLE_TYPES]).toEqual(["news", "radar", "explainer"]);

    const byKey = new Map(captured.map((entry) => [entry.key, entry]));
    for (const key of [
      "seo-sitemap-posts-v1",
      "seo-sitemap-categories-v1",
      "seo-sitemap-authors-v1",
      "seo-sitemap-news-v1",
    ]) {
      expect(byKey.get(key)).toMatchObject({
        revalidate: 300,
        tags: ["sitemap", "posts"],
      });
    }
    expect(byKey.get("seo-feed-posts-v1")).toMatchObject({
      revalidate: 300,
      tags: ["feed", "posts"],
    });
    expect(byKey.get("seo-llms-data-v1")).toMatchObject({
      revalidate: 3600,
      tags: ["llms", "posts", "pages"],
    });
    expect(captured).toHaveLength(6);
  });
});

describe("SEO sitemap queries — lọc published/public/noindex & indexability (P2-10)", () => {
  it("posts: lastmod = content_updated_at, fallback published_at; limit 50.000", async () => {
    let seen: QueryState | null = null;
    const { queries } = await loadQueries({
      resolver: (state) => {
        seen = state;
        return [
          {
            slug: "bai-a",
            contentUpdatedAt: new Date("2026-12-23T03:00:00.000Z"),
            publishedAt: new Date("2026-12-20T03:00:00.000Z"),
          },
          {
            slug: "bai-b",
            contentUpdatedAt: null,
            publishedAt: new Date("2026-12-21T03:00:00.000Z"),
          },
          { slug: "bai-c", contentUpdatedAt: new Date("invalid"), publishedAt: null },
        ];
      },
    });

    const entries = await queries.getSitemapPosts();
    expect(entries).toEqual([
      { slug: "bai-a", lastmod: "2026-12-23T03:00:00.000Z" },
      { slug: "bai-b", lastmod: "2026-12-21T03:00:00.000Z" },
      { slug: "bai-c", lastmod: null },
    ]);
    expect(seen).toMatchObject({ fromTable: "posts", limit: 50_000, whereCalled: true });
  });

  it("categories: chỉ giữ mục có mô tả + ≥ 2 bài public; lastmod mới nhất trong bài/cập nhật mục", async () => {
    let seen: QueryState | null = null;
    const { queries } = await loadQueries({
      resolver: (state) => {
        seen = state;
        return [
          {
            slug: "cong-nghe",
            description: "Mô tả công nghệ",
            updatedAt: new Date("2026-12-21T00:00:00.000Z"),
            publishedCount: 2,
            latestPublishedAt: new Date("2026-12-22T03:00:00.000Z"),
            latestContentUpdatedAt: new Date("2026-12-23T03:00:00.000Z"),
          },
          {
            slug: "thieu-mo-ta",
            description: "   ",
            updatedAt: new Date("2026-12-21T00:00:00.000Z"),
            publishedCount: 5,
            latestPublishedAt: new Date("2026-12-22T03:00:00.000Z"),
            latestContentUpdatedAt: null,
          },
          {
            slug: "chua-du-bai",
            description: "Mô tả",
            updatedAt: new Date("2026-12-21T00:00:00.000Z"),
            publishedCount: 1,
            latestPublishedAt: new Date("2026-12-22T03:00:00.000Z"),
            latestContentUpdatedAt: null,
          },
          {
            slug: "doi-song",
            description: "Mô tả đời sống",
            updatedAt: new Date("2026-12-18T00:00:00.000Z"),
            publishedCount: 3,
            latestPublishedAt: null,
            latestContentUpdatedAt: null,
          },
        ];
      },
    });

    const entries = await queries.getSitemapCategories();
    expect(entries).toEqual([
      { slug: "cong-nghe", lastmod: "2026-12-23T03:00:00.000Z" },
      { slug: "doi-song", lastmod: "2026-12-18T00:00:00.000Z" },
    ]);
    expect(seen).toMatchObject({
      fromTable: "categories",
      limit: 500,
      groupByCount: 1,
      whereCalled: false,
    });
  });

  it("authors: chỉ giữ tác giả có bio + ≥ 1 bài public; lastmod theo bài/cập nhật hồ sơ", async () => {
    let seen: QueryState | null = null;
    const { queries } = await loadQueries({
      resolver: (state) => {
        seen = state;
        return [
          {
            slug: "bien-tap-vien-mau",
            bio: "Phụ trách mảng đời sống.",
            updatedAt: new Date("2026-12-19T00:00:00.000Z"),
            publishedCount: 1,
            latestPublishedAt: new Date("2026-12-22T03:00:00.000Z"),
            latestContentUpdatedAt: null,
          },
          {
            slug: "khong-bio",
            bio: "  ",
            updatedAt: new Date("2026-12-19T00:00:00.000Z"),
            publishedCount: 4,
            latestPublishedAt: new Date("2026-12-22T03:00:00.000Z"),
            latestContentUpdatedAt: null,
          },
          {
            slug: "chua-co-bai",
            bio: "Có bio.",
            updatedAt: new Date("2026-12-19T00:00:00.000Z"),
            publishedCount: 0,
            latestPublishedAt: null,
            latestContentUpdatedAt: null,
          },
        ];
      },
    });

    const entries = await queries.getSitemapAuthors();
    expect(entries).toEqual([
      { slug: "bien-tap-vien-mau", lastmod: "2026-12-22T03:00:00.000Z" },
    ]);
    expect(seen).toMatchObject({
      fromTable: "profiles",
      limit: 500,
      groupByCount: 1,
      whereCalled: true,
    });
  });

  it("news: tối đa 1.000 URL, bài thiếu ngày publish bị loại, giữ tiêu đề gốc", async () => {
    let seen: QueryState | null = null;
    const { queries } = await loadQueries({
      resolver: (state) => {
        seen = state;
        return [
          { slug: "tin-nong", title: "Tin nóng", publishedAt: new Date("2026-12-24T03:00:00.000Z") },
          { slug: "tin-loi", title: "Tin lỗi", publishedAt: null },
        ];
      },
    });

    const entries = await queries.getNewsSitemapEntries();
    expect(entries).toEqual([
      { slug: "tin-nong", title: "Tin nóng", publishedAt: "2026-12-24T03:00:00.000Z" },
      { slug: "tin-loi", title: "Tin lỗi", publishedAt: null },
    ]);
    expect(seen).toMatchObject({ fromTable: "posts", limit: 1_000, whereCalled: true });
  });
});

describe("SEO feed & llms queries — 50 bài mới nhất, tag theo bài, fallback an toàn (P2-10)", () => {
  it("feed: join chuyên mục/tác giả, gom danh sách tag theo bài, limit 50", async () => {
    const states: QueryState[] = [];
    const { queries } = await loadQueries({
      resolver: (state) => {
        states.push(state);
        if (state.fromTable === "post_tags") {
          return [
            { postId: "post-1", name: "Matcha" },
            { postId: "post-1", name: "Đời sống" },
            { postId: "post-2", name: "Công nghệ" },
          ];
        }
        return [
          {
            id: "post-1",
            slug: "bai-mot",
            title: "Bài một",
            dek: "Dek một",
            excerpt: "Trích đoạn một",
            contentJson: { type: "doc", content: [] },
            contentText: "Nội dung một",
            publishedAt: new Date("2026-12-22T03:00:00.000Z"),
            contentUpdatedAt: null,
            categoryName: "Đời sống",
            categorySlug: "doi-song",
            authorName: "Tác giả A",
          },
          {
            id: "post-2",
            slug: "bai-hai",
            title: "Bài hai",
            dek: "Dek hai",
            excerpt: "Trích đoạn hai",
            contentJson: null,
            contentText: "Nội dung hai",
            publishedAt: new Date("2026-12-21T03:00:00.000Z"),
            contentUpdatedAt: new Date("2026-12-23T03:00:00.000Z"),
            categoryName: "Công nghệ",
            categorySlug: "cong-nghe",
            authorName: null,
          },
        ];
      },
    });

    const rows = await queries.getFeedPosts();
    expect(rows).toEqual([
      {
        id: "post-1",
        slug: "bai-mot",
        title: "Bài một",
        dek: "Dek một",
        excerpt: "Trích đoạn một",
        contentJson: { type: "doc", content: [] },
        contentText: "Nội dung một",
        publishedAt: "2026-12-22T03:00:00.000Z",
        contentUpdatedAt: null,
        categoryName: "Đời sống",
        categorySlug: "doi-song",
        authorName: "Tác giả A",
        tags: ["Matcha", "Đời sống"],
      },
      {
        id: "post-2",
        slug: "bai-hai",
        title: "Bài hai",
        dek: "Dek hai",
        excerpt: "Trích đoạn hai",
        contentJson: null,
        contentText: "Nội dung hai",
        publishedAt: "2026-12-21T03:00:00.000Z",
        contentUpdatedAt: "2026-12-23T03:00:00.000Z",
        categoryName: "Công nghệ",
        categorySlug: "cong-nghe",
        authorName: "",
        tags: ["Công nghệ"],
      },
    ]);
    expect(states).toHaveLength(2);
    expect(states[0]).toMatchObject({ fromTable: "posts", limit: 50, whereCalled: true });
    expect(states[0]?.joins).toContain("categories");
    expect(states[0]?.joins).toContain("profiles");
    expect(states[1]).toMatchObject({ fromTable: "post_tags", whereCalled: true });
  });

  it("feed: không có bài thì không truy vấn bảng tag", async () => {
    const tables: unknown[] = [];
    const { queries } = await loadQueries({
      resolver: (state) => {
        tables.push(state.fromTable);
        return [];
      },
    });
    expect(await queries.getFeedPosts()).toEqual([]);
    expect(tables).toEqual(["posts"]);
  });

  it("llms: chuyên mục + 12 bài tiêu biểu (ưu tiên editorial_rank, mới nhất trước)", async () => {
    const states: QueryState[] = [];
    const { queries } = await loadQueries({
      resolver: (state) => {
        states.push(state);
        if (state.fromTable === "categories") {
          return [{ slug: "cong-nghe", name: "Công nghệ", description: null }];
        }
        return [
          {
            slug: "bai-tieu-bieu",
            title: "Bài tiêu biểu",
            excerpt: "Tóm tắt",
            dek: "Dek",
            publishedAt: new Date("2026-12-22T03:00:00.000Z"),
            categoryName: "Công nghệ",
          },
        ];
      },
    });

    expect(await queries.getLlmsData()).toEqual({
      categories: [{ slug: "cong-nghe", name: "Công nghệ", description: null }],
      posts: [
        {
          slug: "bai-tieu-bieu",
          title: "Bài tiêu biểu",
          excerpt: "Tóm tắt",
          dek: "Dek",
          categoryName: "Công nghệ",
          publishedAt: "2026-12-22T03:00:00.000Z",
        },
      ],
    });
    expect(states).toHaveLength(2);
    expect(states[0]).toMatchObject({ fromTable: "categories", limit: 100 });
    expect(states[1]).toMatchObject({ fromTable: "posts", limit: 12, whereCalled: true });
  });

  it("DB lỗi/thiếu env: trả rỗng an toàn, chỉ log tên lỗi — không lộ chuỗi kết nối", async () => {
    const secret = "postgres://user:secret@db.example:6543/postgres";
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { queries } = await loadQueries({
      dbFactory: () => {
        throw new Error(`connect failed ${secret}`);
      },
    });

    expect(await queries.getSitemapPosts()).toEqual([]);
    expect(await queries.getSitemapCategories()).toEqual([]);
    expect(await queries.getSitemapAuthors()).toEqual([]);
    expect(await queries.getNewsSitemapEntries()).toEqual([]);
    expect(await queries.getFeedPosts()).toEqual([]);
    expect(await queries.getLlmsData()).toEqual({ categories: [], posts: [] });
    expect(await queries.getSeoSitemapsData()).toEqual({
      posts: [],
      categories: [],
      authors: [],
      news: [],
    });

    expect(log).toHaveBeenCalled();
    const logged = log.mock.calls.map((args) => args.join(" ")).join("\n");
    expect(logged).toContain("Error");
    expect(logged).not.toContain(secret);
    expect(logged).not.toContain("secret@");
  });
});

describe("SEO queries — thứ tự tuần tự & source guards (P2-10)", () => {
  it("getSeoSitemapsData gọi tuần tự posts → categories → authors → news (không Promise.all)", async () => {
    const order: string[] = [];
    const { queries } = await loadQueries({
      resolver: (state) => {
        if (state.fromTable === "categories") order.push("categories");
        else if (state.fromTable === "profiles") order.push("authors");
        else order.push("posts");
        return [];
      },
    });
    const data = await queries.getSeoSitemapsData();
    expect(data).toEqual({ posts: [], categories: [], authors: [], news: [] });
    expect(order).toEqual(["posts", "categories", "authors", "posts"]);
  });

  it("source: lọc noindex cho sitemap posts/news, lọc loại bài thời sự, không Promise.all", () => {
    const source = readFileSync(
      path.join(process.cwd(), "src", "features", "seo", "queries.ts"),
      "utf8",
    );
    expect(source).not.toMatch(/Promise\.all\s*\(/);
    expect(source.match(/eq\(posts\.noindex, false\)/g)?.length).toBe(2);
    expect(source).toContain("inArray(posts.articleType, [...NEWS_ARTICLE_TYPES])");
    expect(source).toContain("eq(posts.isEvergreen, false)");
    expect(source).toContain("NEWS_WINDOW_HOURS");
    expect(source).toContain("evaluateCategoryIndexability");
    expect(source).toContain("evaluateAuthorIndexability");
  });
});
