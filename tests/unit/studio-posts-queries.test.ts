import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import { normalizeSearchText } from "@/lib/search/normalize";

const actor = (role: AuthActor["role"], id = "user-1"): AuthActor => ({ id, role });
const UPDATED_AT = new Date("2026-12-20T03:30:00.000Z");
const CATEGORY_ID = "11111111-1111-4111-8111-111111111111";

function secretError() {
  return new Error("postgres://user:secret@example.invalid/db");
}

/** Gom các tham số bind trong SQL của Drizzle để kiểm tra điều kiện WHERE thực tế. */
function collectParams(node: unknown, out: unknown[] = []): unknown[] {
  if (typeof node === "string" || typeof node === "number" || typeof node === "boolean") {
    out.push(node);
    return out;
  }
  if (!node || typeof node !== "object") return out;
  const record = node as { value?: unknown; queryChunks?: unknown[] };
  if (Array.isArray(record.queryChunks)) {
    for (const chunk of record.queryChunks) collectParams(chunk, out);
    return out;
  }
  if ("value" in record) collectParams(record.value, out);
  return out;
}

function makeRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "p-1",
    slug: "bai-nhap",
    title: "Bài nháp thật",
    status: "draft",
    visibility: "public",
    noindex: false,
    authorId: "u-ctv",
    authorName: "Cộng Tác Viên",
    categoryName: "Công nghệ",
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

interface QuerySetupOptions {
  categoryRows?: unknown[];
  authorRows?: unknown[];
  countRows?: unknown[];
  postRows?: unknown[];
  failAt?: "categories" | "authors" | "count" | "rows";
}

function setupQueryDb(options: QuerySetupOptions = {}) {
  const state = {
    selectKinds: [] as string[],
    selectDistinctCalls: 0,
    countWhere: null as unknown,
    rowsWhere: null as unknown,
    rowsLimit: null as number | null,
    rowsOffset: null as number | null,
    rowsOrderByCalls: 0,
  };

  const categoryChain = {
    from: () => categoryChain,
    orderBy: async () => {
      if (options.failAt === "categories") throw secretError();
      return options.categoryRows ?? [];
    },
  };

  const authorChain = {
    from: () => authorChain,
    innerJoin: () => authorChain,
    orderBy: async () => {
      if (options.failAt === "authors") throw secretError();
      return options.authorRows ?? [];
    },
  };

  const countChain = {
    from: () => countChain,
    where: (where: unknown) => {
      state.countWhere = where;
      return countChain;
    },
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => {
      if (options.failAt === "count") return Promise.reject(secretError()).then(resolve, reject);
      return Promise.resolve(options.countRows ?? []).then(resolve, reject);
    },
  };

  const rowsChain = {
    from: () => rowsChain,
    innerJoin: () => rowsChain,
    leftJoin: () => rowsChain,
    where: (where: unknown) => {
      state.rowsWhere = where;
      return rowsChain;
    },
    orderBy: () => {
      state.rowsOrderByCalls += 1;
      return rowsChain;
    },
    limit: (limit: number) => {
      state.rowsLimit = limit;
      return rowsChain;
    },
    offset: async (offset: number) => {
      state.rowsOffset = offset;
      if (options.failAt === "rows") throw secretError();
      return options.postRows ?? [];
    },
  };

  vi.doMock("@/db", () => ({
    getDb: () => ({
      select: (fields: Record<string, unknown>) => {
        const keys = Object.keys(fields);
        if (keys.includes("total")) {
          state.selectKinds.push("count");
          return countChain;
        }
        if (keys.includes("authorName") || keys.includes("categoryName")) {
          state.selectKinds.push("rows");
          return rowsChain;
        }
        state.selectKinds.push("categories");
        return categoryChain;
      },
      selectDistinct: () => {
        state.selectDistinctCalls += 1;
        state.selectKinds.push("authors");
        return authorChain;
      },
    }),
  }));
  return state;
}

interface MutationSetupOptions {
  categoryRows?: unknown[];
  takenRows?: unknown[] | (() => unknown[]);
  insertResults?: Array<{ ok: true; row?: unknown } | { ok: false; error: unknown }>;
  failTaken?: boolean;
  failCategory?: boolean;
}

function setupMutationDb(options: MutationSetupOptions = {}) {
  const state = {
    getDbCalls: 0,
    categoryChecks: 0,
    takenChecks: 0,
    insertedValues: [] as Record<string, unknown>[],
  };
  const insertQueue = [...(options.insertResults ?? [{ ok: true as const }])];

  const insertChain = {
    values: (values: Record<string, unknown>) => {
      state.insertedValues.push(values);
      return insertChain;
    },
    returning: async () => {
      const next = insertQueue.shift() ?? { ok: true as const };
      if (!next.ok) throw next.error;
      const row = next.ok ? next.row : undefined;
      return [
        row ?? {
          id: "created-1",
          slug: (state.insertedValues[state.insertedValues.length - 1]?.slug ?? "slug") as string,
          title: (state.insertedValues[state.insertedValues.length - 1]?.title ?? "title") as string,
        },
      ];
    },
  };

  const categoryChain = {
    from: () => categoryChain,
    where: () => categoryChain,
    limit: async () => {
      state.categoryChecks += 1;
      if (options.failCategory) throw secretError();
      return options.categoryRows ?? [{ id: CATEGORY_ID }];
    },
  };

  const takenChain = {
    from: () => takenChain,
    where: async () => {
      state.takenChecks += 1;
      if (options.failTaken) throw secretError();
      const rows =
        typeof options.takenRows === "function" ? options.takenRows() : (options.takenRows ?? []);
      return rows;
    },
  };

  const getDb = () => {
    state.getDbCalls += 1;
    return {
      select: (fields: Record<string, unknown>) => {
        const keys = Object.keys(fields);
        return keys.includes("slug") ? takenChain : categoryChain;
      },
      insert: () => insertChain,
    };
  };

  vi.doMock("@/db", () => ({ getDb }));
  return state;
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/db");
  vi.restoreAllMocks();
});

/* -------------------------------------------------------------------------- */
/* Truy vấn danh sách                                                         */
/* -------------------------------------------------------------------------- */

describe("listStudioPosts — phạm vi quyền, lọc, phân trang, không N+1 (P3-03)", () => {
  it("contributor: chỉ 3 truy vấn tuần tự, kẹp author_id, bỏ qua ?author, clamp page và lọc row lạ", async () => {
    const state = setupQueryDb({
      categoryRows: [{ id: "c-1", slug: "cong-nghe", name: "Công nghệ" }],
      authorRows: [{ id: "user-2", slug: "tac-gia-b", name: "Tác Giả B" }],
      countRows: [{ total: "12" }],
      postRows: [
        makeRow(),
        makeRow({ id: "p-2", status: "bogus" }),
        makeRow({ id: "p-3", visibility: "secret" }),
      ],
    });
    const queries = await import("@/features/studio/posts-queries");
    const data = await queries.listStudioPosts(actor("contributor", "u-ctv"), {
      status: "draft",
      category: "cong-nghe",
      author: "tac-gia-b",
      q: "Trà Sữa",
      page: 99,
    });

    expect(data.ok).toBe(true);
    expect(data.meta).toMatchObject({ page: 2, totalPages: 2, totalItems: 12, limit: 10, offset: 10 });
    expect(data.items).toHaveLength(1);
    expect(data.items[0]?.title).toBe("Bài nháp thật");
    expect(data.showAuthor).toBe(false);
    expect(data.canFilterAuthor).toBe(false);
    expect(data.authors).toEqual([]);
    expect(data.filters).toEqual({
      status: "draft",
      category: "cong-nghe",
      author: null,
      q: "Trà Sữa",
    });

    expect(state.selectDistinctCalls).toBe(0);
    expect(state.selectKinds).toEqual(["categories", "count", "rows"]);
    expect(state.rowsLimit).toBe(10);
    expect(state.rowsOffset).toBe(10);
    expect(state.rowsOrderByCalls).toBe(1);

    const countParams = collectParams(state.countWhere);
    expect(countParams).toContain("u-ctv");
    expect(countParams).toContain("draft");
    expect(countParams).toContain("c-1");
    expect(countParams).toContain("%tra%");
    expect(countParams).toContain("%sua%");
    expect(countParams).not.toContain("user-2");
    expect(countParams).not.toContain("tac-gia-b");

    const rowsParams = collectParams(state.rowsWhere);
    expect(rowsParams).toContain("u-ctv");
  });

  it("mọi role bị kẹp quyền (author) đều không gọi selectDistinct tác giả", async () => {
    const state = setupQueryDb({
      categoryRows: [],
      countRows: [{ total: 0 }],
    });
    const queries = await import("@/features/studio/posts-queries");
    const data = await queries.listStudioPosts(actor("author", "u-tg"), {
      status: null,
      category: null,
      author: "khac",
      q: "",
      page: 1,
    });
    expect(data.ok).toBe(true);
    expect(data.items).toEqual([]);
    expect(state.selectDistinctCalls).toBe(0);
    // total = 0: dừng sau count, không truy vấn rows.
    expect(state.selectKinds).toEqual(["categories", "count"]);
    expect(state.rowsLimit).toBeNull();
  });

  it("editor: thêm truy vấn tác giả (tối đa 4 truy vấn), lọc theo author thật, không lọc owner, không query theo từng bài", async () => {
    const rows = Array.from({ length: 10 }, (_, index) =>
      makeRow({
        id: `p-${index + 1}`,
        slug: `bai-${index + 1}`,
        title: `Bài viết ${index + 1}`,
        authorId: index % 2 === 0 ? "user-2" : "user-1",
        authorName: index % 2 === 0 ? "Tác Giả B" : "Tác Giả A",
      }),
    );
    const state = setupQueryDb({
      categoryRows: [
        { id: "c-1", slug: "cong-nghe", name: "Công nghệ" },
        { id: "c-2", slug: "doi-song", name: "Đời sống" },
      ],
      authorRows: [
        { id: "user-1", slug: "tac-gia-a", name: "Tác Giả A" },
        { id: "user-2", slug: "tac-gia-b", name: "Tác Giả B" },
      ],
      countRows: [{ total: 25 }],
      postRows: rows,
    });
    const queries = await import("@/features/studio/posts-queries");
    const data = await queries.listStudioPosts(actor("editor", "u-ed"), {
      status: "published",
      category: "doi-song",
      author: "tac-gia-b",
      q: "mùa đông",
      page: 2,
    });

    expect(data.ok).toBe(true);
    expect(data.items).toHaveLength(10);
    expect(data.showAuthor).toBe(true);
    expect(data.canFilterAuthor).toBe(true);
    expect(data.authors).toEqual([
      { value: "tac-gia-a", label: "Tác Giả A" },
      { value: "tac-gia-b", label: "Tác Giả B" },
    ]);
    expect(data.meta).toMatchObject({ page: 2, totalPages: 3, firstItem: 11, lastItem: 20 });
    expect(data.filters).toEqual({
      status: "published",
      category: "doi-song",
      author: "tac-gia-b",
      q: "mùa đông",
    });

    // 10 row hiển thị vẫn chỉ 4 truy vấn cố định — không N+1.
    expect(state.selectDistinctCalls).toBe(1);
    expect(state.selectKinds).toEqual(["categories", "authors", "count", "rows"]);
    expect(state.rowsLimit).toBe(10);
    expect(state.rowsOffset).toBe(10);

    const countParams = collectParams(state.countWhere);
    expect(countParams).toContain("published");
    expect(countParams).toContain("c-2");
    expect(countParams).toContain("user-2");
    expect(countParams).toContain("%mua%");
    expect(countParams).toContain("%dong%");
    expect(countParams).not.toContain("u-ed");
    expect(collectParams(state.rowsWhere)).toContain("user-2");
  });

  it("editor không lọc gì: count không cần WHERE, rows không cần WHERE, vẫn chuẩn 4 truy vấn", async () => {
    const state = setupQueryDb({
      categoryRows: [],
      authorRows: [],
      countRows: [{ total: 1 }],
      postRows: [makeRow({ id: "p-1" })],
    });
    const queries = await import("@/features/studio/posts-queries");
    const data = await queries.listStudioPosts(actor("admin", "u-ad"), {
      status: null,
      category: null,
      author: null,
      q: "",
      page: 1,
    });
    expect(data.ok).toBe(true);
    expect(data.items).toHaveLength(1);
    expect(state.selectKinds).toEqual(["categories", "authors", "count", "rows"]);
    expect(state.countWhere).toBeNull();
    expect(state.rowsWhere).toBeNull();
    expect(state.rowsOffset).toBe(0);
  });

  it("slug category/author lạ trên URL bị bỏ khỏi WHERE và filters trả về view", async () => {
    const state = setupQueryDb({
      categoryRows: [{ id: "c-1", slug: "cong-nghe", name: "Công nghệ" }],
      authorRows: [{ id: "user-1", slug: "tac-gia-a", name: "Tác Giả A" }],
      countRows: [{ total: 0 }],
    });
    const queries = await import("@/features/studio/posts-queries");
    const data = await queries.listStudioPosts(actor("editor", "u-ed"), {
      status: null,
      category: "khong-ton-tai",
      author: "cung-khong",
      q: "",
      page: 1,
    });
    expect(data.ok).toBe(true);
    expect(data.filters).toEqual({ status: null, category: null, author: null, q: "" });
    expect(collectParams(state.countWhere)).not.toContain("c-1");
    expect(collectParams(state.countWhere)).not.toContain("user-1");
  });

  it("mỗi nhánh lỗi DB đều trả fallback ok:false và chỉ log tên lỗi, không lộ DSN", async () => {
    for (const failAt of ["categories", "authors", "count", "rows"] as const) {
      vi.resetModules();
      setupQueryDb({
        failAt,
        countRows: failAt === "rows" ? [{ total: 1 }] : undefined,
      });
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const queries = await import("@/features/studio/posts-queries");
      const role = failAt === "authors" ? "editor" : "contributor";
      const data = await queries.listStudioPosts(actor(role, "u-1"), {
        status: null,
        category: null,
        author: null,
        q: "",
        page: 1,
      });
      expect(data.ok, failAt).toBe(false);
      expect(data.items, failAt).toEqual([]);
      const logged = errorSpy.mock.calls.flat().join(" ");
      expect(logged, failAt).toContain("[studio] post list unavailable (Error)");
      expect(logged, failAt).not.toContain("secret");
      expect(logged, failAt).not.toContain("postgres://");
      vi.restoreAllMocks();
    }

    vi.resetModules();
    vi.doMock("@/db", () => ({
      getDb: () => {
        throw secretError();
      },
    }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const queries = await import("@/features/studio/posts-queries");
    const data = await queries.listStudioPosts(actor("editor", "u-ed"), {
      status: null,
      category: null,
      author: null,
      q: "",
      page: 1,
    });
    expect(data.ok).toBe(false);
    expect(data.canFilterAuthor).toBe(true);
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] post list unavailable (Error)");
    expect(logged).not.toContain("secret");
  });

  it("getStudioNewPostOptions: trả chuyên mục thật và fallback an toàn khi DB lỗi", async () => {
    setupQueryDb({
      categoryRows: [
        { id: "c-1", slug: "cong-nghe", name: "Công nghệ" },
        { id: "c-2", slug: "doi-song", name: "Đời sống" },
      ],
    });
    let queries = await import("@/features/studio/posts-queries");
    expect(await queries.getStudioNewPostOptions()).toEqual({
      ok: true,
      categories: [
        { id: "c-1", name: "Công nghệ", slug: "cong-nghe" },
        { id: "c-2", name: "Đời sống", slug: "doi-song" },
      ],
    });

    vi.resetModules();
    setupQueryDb({ failAt: "categories" });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    queries = await import("@/features/studio/posts-queries");
    expect(await queries.getStudioNewPostOptions()).toEqual({ ok: false, categories: [] });
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] new post options unavailable (Error)");
    expect(logged).not.toContain("secret");
  });
});

/* -------------------------------------------------------------------------- */
/* Ghi bản nháp mới                                                           */
/* -------------------------------------------------------------------------- */

const baseInput = {
  title: "Trà Sữa & Mùa Đông ở Hà Nội!",
  slug: "",
  categoryId: CATEGORY_ID,
  dek: "  Ấm áp và dịu nhẹ. ",
};

describe("createStudioDraft — luôn draft, tự sinh slug duy nhất, không nhận quyền từ client (P3-03)", () => {
  it("role không có post:create (reader) bị chặn trước khi chạm DB", async () => {
    const state = setupMutationDb();
    const mutations = await import("@/features/studio/posts-mutations");
    const result = await mutations.createStudioDraft(actor("reader", "u-reader"), baseInput);
    expect(result).toEqual({ ok: false, error: "forbidden" });
    expect(state.getDbCalls).toBe(0);
  });

  it("chuyên mục không tồn tại: báo category_not_found, không insert", async () => {
    const state = setupMutationDb({ categoryRows: [] });
    const mutations = await import("@/features/studio/posts-mutations");
    const result = await mutations.createStudioDraft(actor("contributor", "u-ctv"), baseInput);
    expect(result).toEqual({ ok: false, error: "category_not_found" });
    expect(state.insertedValues).toEqual([]);
  });

  it("luôn ghi draft + authorId là actor, slug sinh từ tiêu đề có dấu, nội dung chuẩn hoá tìm kiếm", async () => {
    const state = setupMutationDb();
    const mutations = await import("@/features/studio/posts-mutations");
    const result = await mutations.createStudioDraft(actor("contributor", "u-ctv"), baseInput);
    expect(result).toEqual({
      ok: true,
      post: { id: "created-1", slug: "tra-sua-mua-dong-o-ha-noi", title: baseInput.title },
    });
    expect(state.insertedValues).toHaveLength(1);
    const values = state.insertedValues[0] ?? {};
    expect(values).toMatchObject({
      title: baseInput.title,
      dek: baseInput.dek,
      slug: "tra-sua-mua-dong-o-ha-noi",
      primaryCategoryId: CATEGORY_ID,
      authorId: "u-ctv",
      status: "draft",
      visibility: "public",
      articleType: "explainer",
      searchText: normalizeSearchText(`${baseInput.title} ${baseInput.dek}`),
    });
    expect(values).not.toHaveProperty("publishedAt");
    expect(values).not.toHaveProperty("editorId");
    expect(values).not.toHaveProperty("noindex");
    // Không có trường nào từ client ngoài 4 trường đã validate.
    expect(Object.keys(values).sort()).toEqual(
      [
        "articleType",
        "authorId",
        "dek",
        "primaryCategoryId",
        "searchText",
        "slug",
        "status",
        "title",
        "visibility",
      ].sort(),
    );
  });

  it("slug do người dùng nhập giữ nguyên; trùng slug thì thêm hậu tố -2, -3 tất định", async () => {
    let state = setupMutationDb({
      takenRows: [{ slug: "my-custom-slug" }, { slug: "my-custom-slug-2" }],
    });
    let mutations = await import("@/features/studio/posts-mutations");
    const result = await mutations.createStudioDraft(actor("author", "u-tg"), {
      ...baseInput,
      slug: "my-custom-slug",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.post.slug).toBe("my-custom-slug-3");
    expect(state.insertedValues[0]?.slug).toBe("my-custom-slug-3");
    expect(state.takenChecks).toBe(1);

    vi.resetModules();
    state = setupMutationDb({ takenRows: [] });
    mutations = await import("@/features/studio/posts-mutations");
    const fresh = await mutations.createStudioDraft(actor("author", "u-tg"), {
      ...baseInput,
      slug: "giu-nguyen-slug",
    });
    expect(fresh.ok).toBe(true);
    expect(state.insertedValues[0]?.slug).toBe("giu-nguyen-slug");
  });

  it("đua slug lúc ghi (unique violation 23505) được thử lại với slug kế tiếp", async () => {
    let taken: unknown[] = [];
    const state = setupMutationDb({
      takenRows: () => taken,
      insertResults: [
        { ok: false, error: Object.assign(new Error("duplicate key"), { code: "23505" }) },
        { ok: true, row: { id: "created-2", slug: "tra-sua-mua-dong-o-ha-noi-2", title: baseInput.title } },
      ],
    });
    // Lần thử slug đầu thành công về SELECT nhưng lúc INSERT bị đụng; lần 2 thấy slug gốc đã bị chiếm.
    const mutations = await import("@/features/studio/posts-mutations");
    const originalReturning = state.insertedValues.length;
    // Chèn slug bị chiếm sau lần insert đầu bằng cách cập nhật mảng taken khi bắt đầu vòng 2.
    const resultPromise = mutations.createStudioDraft(actor("contributor", "u-ctv"), baseInput);
    queueMicrotask(() => {
      taken = [{ slug: "tra-sua-mua-dong-o-ha-noi" }];
    });
    const result = await resultPromise;
    expect(result.ok).toBe(true);
    expect(state.insertedValues.length).toBe(2);
    expect(state.takenChecks).toBe(2);
    expect(state.insertedValues[0]?.slug).toBe("tra-sua-mua-dong-o-ha-noi");
    // Khi mảng taken đổi giữa 2 vòng, slug lần 2 phải khác slug lần 1.
    expect(state.insertedValues[1]?.slug).not.toBe(state.insertedValues[0]?.slug);
    expect(originalReturning).toBe(0);
  });

  it("tiêu đề không còn ký tự hợp lệ → slug fallback bai-viet; lỗi DB/lỗi insert trả db_error, chỉ log tên lỗi", async () => {
    let state = setupMutationDb();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let mutations = await import("@/features/studio/posts-mutations");
    const fallback = await mutations.createStudioDraft(actor("editor", "u-ed"), {
      ...baseInput,
      title: "!!!",
      dek: "",
      slug: "",
    });
    expect(fallback.ok).toBe(true);
    expect(state.insertedValues[0]?.slug).toBe("bai-viet");

    vi.resetModules();
    state = setupMutationDb({ failTaken: true });
    mutations = await import("@/features/studio/posts-mutations");
    expect(await mutations.createStudioDraft(actor("editor", "u-ed"), baseInput)).toEqual({
      ok: false,
      error: "db_error",
    });

    vi.resetModules();
    setupMutationDb({ insertResults: [{ ok: false, error: secretError() }] });
    mutations = await import("@/features/studio/posts-mutations");
    expect(await mutations.createStudioDraft(actor("editor", "u-ed"), baseInput)).toEqual({
      ok: false,
      error: "db_error",
    });
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] create draft failed (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");

    vi.resetModules();
    vi.doMock("@/db", () => ({
      getDb: () => {
        throw secretError();
      },
    }));
    mutations = await import("@/features/studio/posts-mutations");
    expect(await mutations.createStudioDraft(actor("editor", "u-ed"), baseInput)).toEqual({
      ok: false,
      error: "db_error",
    });
  });
});
