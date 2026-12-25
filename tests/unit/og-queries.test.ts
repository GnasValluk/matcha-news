import { afterEach, describe, expect, it, vi } from "vitest";

const TABLE_NAME_SYMBOL = Symbol.for("drizzle:Name");

function tableName(table: unknown): string {
  if (!table || typeof table !== "object") return "";
  const name = (table as Record<symbol, unknown>)[TABLE_NAME_SYMBOL];
  return typeof name === "string" ? name : "";
}

interface QueryState {
  fromTable: string;
  joins: number;
  whereCalled: boolean;
}

type Resolver = (state: QueryState) => unknown[];

function createDb(resolver: Resolver) {
  return {
    select: () => {
      const state: QueryState = { fromTable: "", joins: 0, whereCalled: false };
      const chain = {
        from(table: unknown) {
          state.fromTable = tableName(table);
          return chain;
        },
        innerJoin() {
          state.joins += 1;
          return chain;
        },
        leftJoin() {
          state.joins += 1;
          return chain;
        },
        where() {
          state.whereCalled = true;
          return chain;
        },
        limit(limit: number) {
          expect(limit).toBe(1);
          return Promise.resolve(resolver(state));
        },
      };
      return chain;
    },
  };
}

describe("OG data loader — subject tối thiểu, fallback an toàn (P2-11)", () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock("@/db");
    vi.restoreAllMocks();
  });

  it("slug sai không chạm DB; lỗi DB trả null an toàn, chỉ log tên lỗi", async () => {
    vi.resetModules();
    let getDbCalls = 0;
    vi.doMock("@/db", () => ({
      getDb: () => {
        getDbCalls += 1;
        throw new Error("postgres://user:secret@example.invalid/db");
      },
    }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const queries = await import("@/features/og/queries");

    for (const invalid of ["Slug Không Hợp Lệ", "../etc/passwd", "", "a_b", "-abc", "a".repeat(71)]) {
      expect(await queries.getOgSubject("article", invalid), invalid).toBeNull();
      expect(await queries.getOgSubject("category", invalid), invalid).toBeNull();
      expect(await queries.getOgSubject("author", invalid), invalid).toBeNull();
    }
    expect(getDbCalls).toBe(0);

    expect(await queries.getOgSubject("article", "bai-that")).toBeNull();
    expect(getDbCalls).toBe(1);
    expect(await queries.getOgSubject("category", "cong-nghe")).toBeNull();
    expect(getDbCalls).toBe(2);
    expect(await queries.getOgSubject("author", "bien-tap-vien-mau")).toBeNull();
    expect(getDbCalls).toBe(3);

    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("article lookup failed");
    expect(logged).toContain("category lookup failed");
    expect(logged).toContain("author lookup failed");
    expect(logged).toContain("Error");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });

  it("map đúng subject bài viết/chuyên mục/tác giả; thiếu dữ liệu phụ dùng mặc định rỗng", async () => {
    vi.resetModules();
    const publishedAt = new Date("2026-12-20T03:00:00.000Z");
    const calls: QueryState[] = [];
    const rows: Record<string, unknown[]> = {
      posts: [
        {
          slug: "tri-tue-nhan-tao",
          title: "Trí tuệ nhân tạo và tương lai của báo chí Việt Nam",
          articleType: "explainer",
          categorySlug: "cong-nghe",
          categoryName: "Công nghệ",
          authorName: "Nguyễn Thị Phương Thảo",
          publishedAt,
          contentVersion: 4,
        },
      ],
      categories: [{ slug: "cong-nghe", name: "Công nghệ", description: null }],
      profiles: [
        {
          slug: "bien-tap-vien-mau",
          displayName: "Biên tập viên mẫu",
          bio: null,
          expertise: ["Công nghệ", "Trí tuệ nhân tạo"],
        },
      ],
    };
    const db = createDb((state) => {
      calls.push(state);
      return rows[state.fromTable] ?? [];
    });
    vi.doMock("@/db", () => ({ getDb: () => db }));

    const queries = await import("@/features/og/queries");

    const article = await queries.getOgSubject("article", "tri-tue-nhan-tao");
    expect(article).toEqual({
      slug: "tri-tue-nhan-tao",
      title: "Trí tuệ nhân tạo và tương lai của báo chí Việt Nam",
      articleType: "explainer",
      categorySlug: "cong-nghe",
      categoryName: "Công nghệ",
      authorName: "Nguyễn Thị Phương Thảo",
      publishedAt: "2026-12-20T03:00:00.000Z",
      contentVersion: 4,
    });
    expect(calls[0]).toMatchObject({ fromTable: "posts", joins: 2, whereCalled: true });

    const category = await queries.getOgSubject("category", "cong-nghe");
    expect(category).toEqual({ slug: "cong-nghe", name: "Công nghệ", description: "" });
    expect(calls[1]).toMatchObject({ fromTable: "categories", joins: 0, whereCalled: true });

    const author = await queries.getOgSubject("author", "bien-tap-vien-mau");
    expect(author).toEqual({
      slug: "bien-tap-vien-mau",
      displayName: "Biên tập viên mẫu",
      bio: "",
      expertise: ["Công nghệ", "Trí tuệ nhân tạo"],
    });
    expect(calls[2]).toMatchObject({ fromTable: "profiles", joins: 0, whereCalled: true });

    // Không có dòng → null (fallback ở handler).
    rows.posts = [];
    rows.categories = [];
    rows.profiles = [];
    expect(await queries.getOgSubject("article", "khong-ton-tai")).toBeNull();
    expect(await queries.getOgSubject("category", "khong-ton-tai")).toBeNull();
    expect(await queries.getOgSubject("author", "khong-ton-tai")).toBeNull();
  });
});
