import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import { buildPagination } from "@/lib/pagination";
import { parseNewStudioPostInput } from "@/features/studio/post-schemas";
import {
  buildStudioPostListData,
  buildStudioPostListHref,
  createFailedStudioPostListData,
  hasActiveStudioPostFilters,
  isStudioPostsCreatedNotice,
  parseStudioPostListParams,
  resolveStudioPostScope,
} from "@/features/studio/posts-model";
import { StudioNewPostView } from "@/features/studio/new-post-view";
import { StudioPostsView } from "@/features/studio/posts-view";
import type {
  StudioPostListData,
  StudioPostListFilters,
  StudioRecentPost,
  StudioRecentPostRow,
} from "@/features/studio/types";

vi.mock("@/features/studio/post-actions", () => ({
  createStudioPostAction: vi.fn(async () => ({ status: "idle" })),
}));

const actor = (role: AuthActor["role"], id = "user-1"): AuthActor => ({ id, role });
const UPDATED_AT = new Date("2026-12-20T03:30:00.000Z");

function makeRow(overrides: Partial<StudioRecentPostRow> = {}): StudioRecentPostRow {
  return {
    id: "p-1",
    slug: "tra-sua-mua-dong",
    title: "Trà sữa và mùa đông ở Hà Nội",
    status: "draft",
    visibility: "public",
    noindex: false,
    authorId: "user-1",
    authorName: "Tác Giả A",
    categoryName: "Đời sống",
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

const CATEGORY_RECORDS = [
  { id: "c-1", slug: "cong-nghe", name: "Công nghệ" },
  { id: "c-2", slug: "doi-song", name: "Đời sống" },
];

function makePost(overrides: Partial<StudioRecentPost> = {}): StudioRecentPost {
  return {
    id: "p-1",
    title: "Trà sữa và mùa đông ở Hà Nội",
    status: "draft",
    categoryName: "Đời sống",
    authorName: "Tác Giả A",
    updatedAtLabel: "20/12/2026 10:30",
    updatedAtIso: "2026-12-20T10:30:00+07:00",
    href: null,
    ...overrides,
  };
}

const AUTHOR_RECORDS = [
  { id: "user-1", slug: "tac-gia-a", name: "Tác Giả A" },
  { id: "user-2", slug: "tac-gia-b", name: "Tác Giả B" },
];

function makeFilters(overrides: Partial<StudioPostListFilters> = {}): StudioPostListFilters {
  return { status: null, category: null, author: null, q: "", ...overrides };
}

function makeListData(overrides: Partial<StudioPostListData> = {}): StudioPostListData {
  const filters = overrides.filters ?? makeFilters();
  return {
    ok: true,
    items: [],
    meta: buildPagination(0, { page: 1, pageSize: 10 }),
    filters,
    categories: [
      { value: "cong-nghe", label: "Công nghệ" },
      { value: "doi-song", label: "Đời sống" },
    ],
    authors: [
      { value: "tac-gia-a", label: "Tác Giả A" },
      { value: "tac-gia-b", label: "Tác Giả B" },
    ],
    showAuthor: true,
    canFilterAuthor: true,
    canCreatePost: true,
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

/* -------------------------------------------------------------------------- */
/* URL state + model thuần                                                    */
/* -------------------------------------------------------------------------- */

describe("URL state danh sách bài viết Studio (P3-03)", () => {
  it("đọc query lenient: giá trị hợp lệ được giữ, giá trị lạ bị bỏ thay vì làm lỗi trang", () => {
    expect(parseStudioPostListParams(undefined)).toEqual({
      status: null,
      category: null,
      author: null,
      q: "",
      page: 1,
    });

    expect(
      parseStudioPostListParams({
        status: "draft",
        category: "cong-nghe",
        author: "tac-gia-a",
        q: "  trà   sữa\tmùa đông  ",
        page: "2",
      }),
    ).toEqual({
      status: "draft",
      category: "cong-nghe",
      author: "tac-gia-a",
      q: "trà sữa mùa đông",
      page: 2,
    });

    expect(
      parseStudioPostListParams({
        status: "khong-hop-le",
        category: "Cong Nghe!",
        author: "../etc/passwd",
        q: "x".repeat(160),
        page: "-3",
      }),
    ).toEqual({
      status: null,
      category: null,
      author: null,
      q: "x".repeat(100),
      page: 1,
    });

    // Tham số lặp (mảng) lấy phần tử chuỗi đầu tiên; page vượt ngưỡng bị kẹp.
    expect(
      parseStudioPostListParams({
        status: ["published", "draft"],
        page: "999999",
        q: ["tìm", "khác"],
      }),
    ).toMatchObject({ status: "published", page: 9999, q: "tìm" });
  });

  it("dựng href ổn định, trang 1 bỏ page, encode tiếng Việt và bỏ page sai", () => {
    const filters = makeFilters({
      status: "draft",
      category: "cong-nghe",
      author: "tac-gia-a",
      q: "trà sữa",
    });
    expect(buildStudioPostListHref(filters, 1)).toBe(
      "/studio/bai-viet?q=tr%C3%A0+s%E1%BB%AFa&status=draft&category=cong-nghe&author=tac-gia-a",
    );
    expect(buildStudioPostListHref(filters, 3)).toBe(
      "/studio/bai-viet?q=tr%C3%A0+s%E1%BB%AFa&status=draft&category=cong-nghe&author=tac-gia-a&page=3",
    );
    expect(buildStudioPostListHref(makeFilters({ q: "  trà  " }), 0)).toBe(
      "/studio/bai-viet?q=tr%C3%A0",
    );
    expect(buildStudioPostListHref(makeFilters(), 1)).toBe("/studio/bai-viet");
    expect(buildStudioPostListHref(makeFilters({ q: "   " }), 1)).toBe("/studio/bai-viet");
  });

  it("cờ tạo thành công và nhận diện bộ lọc đang bật", () => {
    expect(isStudioPostsCreatedNotice({ tao: "thanh-cong" })).toBe(true);
    expect(isStudioPostsCreatedNotice({ tao: ["thanh-cong"] })).toBe(true);
    expect(isStudioPostsCreatedNotice({ tao: "khac" })).toBe(false);
    expect(isStudioPostsCreatedNotice({})).toBe(false);
    expect(isStudioPostsCreatedNotice(undefined)).toBe(false);

    expect(hasActiveStudioPostFilters(makeFilters())).toBe(false);
    expect(hasActiveStudioPostFilters(makeFilters({ q: "  " }))).toBe(false);
    expect(hasActiveStudioPostFilters(makeFilters({ status: "draft" }))).toBe(true);
    expect(hasActiveStudioPostFilters(makeFilters({ category: "cong-nghe" }))).toBe(true);
    expect(hasActiveStudioPostFilters(makeFilters({ author: "tac-gia-a" }))).toBe(true);
    expect(hasActiveStudioPostFilters(makeFilters({ q: "trà" }))).toBe(true);
  });

  it("resolveStudioPostScope: contributor/author luôn bị kẹp về bài của chính mình, bỏ qua ?author", () => {
    const scope = resolveStudioPostScope(
      actor("contributor", "u-ctv"),
      {
        status: "draft",
        category: "cong-nghe",
        author: "tac-gia-b",
        q: "Trà Sữa",
      },
      CATEGORY_RECORDS,
      AUTHOR_RECORDS,
      false,
    );
    expect(scope.ownerId).toBe("u-ctv");
    expect(scope.authorId).toBeNull();
    expect(scope.categoryId).toBe("c-1");
    expect(scope.filters).toEqual({
      status: "draft",
      category: "cong-nghe",
      author: null,
      q: "Trà Sữa",
    });
    expect(scope.searchTokens).toEqual(["tra", "sua"]);

    const authorScope = resolveStudioPostScope(
      actor("author", "u-tg"),
      { status: null, category: null, author: "tac-gia-b", q: "" },
      CATEGORY_RECORDS,
      AUTHOR_RECORDS,
      false,
    );
    expect(authorScope.ownerId).toBe("u-tg");
    expect(authorScope.filters.author).toBeNull();
  });

  it("resolveStudioPostScope: editor+ lọc được theo author thật; slug không tồn tại bị bỏ khỏi URL state", () => {
    const editorScope = resolveStudioPostScope(
      actor("editor", "u-ed"),
      { status: "published", category: "doi-song", author: "tac-gia-b", q: "" },
      CATEGORY_RECORDS,
      AUTHOR_RECORDS,
      true,
    );
    expect(editorScope.ownerId).toBeNull();
    expect(editorScope.categoryId).toBe("c-2");
    expect(editorScope.authorId).toBe("user-2");
    expect(editorScope.filters).toEqual({
      status: "published",
      category: "doi-song",
      author: "tac-gia-b",
      q: "",
    });

    const bogus = resolveStudioPostScope(
      actor("admin", "u-ad"),
      { status: null, category: "khong-co", author: "khong-co", q: "" },
      CATEGORY_RECORDS,
      AUTHOR_RECORDS,
      true,
    );
    expect(bogus.categoryId).toBeNull();
    expect(bogus.authorId).toBeNull();
    expect(bogus.filters.category).toBeNull();
    expect(bogus.filters.author).toBeNull();
  });

  it("buildStudioPostListData: contributor không nhận cột/bộ lọc tác giả dù dữ liệu truyền vào có authors", () => {
    const scope = resolveStudioPostScope(
      actor("contributor", "u-ctv"),
      { status: null, category: null, author: null, q: "" },
      CATEGORY_RECORDS,
      AUTHOR_RECORDS,
      false,
    );
    const data = buildStudioPostListData({
      actor: actor("contributor", "u-ctv"),
      meta: buildPagination(1, { page: 1, pageSize: 10 }),
      rows: [makeRow({ authorId: "u-ctv" })],
      scope,
      categories: CATEGORY_RECORDS,
      authors: AUTHOR_RECORDS,
    });
    expect(data.ok).toBe(true);
    expect(data.showAuthor).toBe(false);
    expect(data.canFilterAuthor).toBe(false);
    expect(data.canCreatePost).toBe(true);
    expect(data.authors).toEqual([]);
    expect(data.categories).toHaveLength(2);
    expect(data.items[0]?.title).toBe("Trà sữa và mùa đông ở Hà Nội");
    expect(data.items[0]?.href).toBeNull();
  });

  it("buildStudioPostListData: editor thấy cột tác giả, options tác giả và link bài đã xuất bản", () => {
    const editor = actor("editor", "u-ed");
    const scope = resolveStudioPostScope(
      editor,
      { status: null, category: null, author: null, q: "" },
      CATEGORY_RECORDS,
      AUTHOR_RECORDS,
      true,
    );
    const data = buildStudioPostListData({
      actor: editor,
      meta: buildPagination(2, { page: 1, pageSize: 10 }),
      rows: [
        makeRow(),
        makeRow({
          id: "p-2",
          slug: "bai-da-dang",
          title: "Bài đã đăng",
          status: "published",
          visibility: "public",
        }),
      ],
      scope,
      categories: CATEGORY_RECORDS,
      authors: AUTHOR_RECORDS,
    });
    expect(data.showAuthor).toBe(true);
    expect(data.canFilterAuthor).toBe(true);
    expect(data.authors).toEqual([
      { value: "tac-gia-a", label: "Tác Giả A" },
      { value: "tac-gia-b", label: "Tác Giả B" },
    ]);
    expect(data.items[0]?.href).toBeNull();
    expect(data.items[1]?.href).toBe("/bai-viet/bai-da-dang");
  });

  it("createFailedStudioPostListData: ok:false, rỗng, contributor không giữ lọc author", () => {
    const failedEditor = createFailedStudioPostListData(actor("editor"), {
      status: "draft",
      category: "cong-nghe",
      author: "tac-gia-a",
      q: "trà",
      page: 3,
    });
    expect(failedEditor).toMatchObject({
      ok: false,
      items: [],
      showAuthor: true,
      canFilterAuthor: true,
      canCreatePost: true,
      categories: [],
      authors: [],
      filters: { status: "draft", category: "cong-nghe", author: "tac-gia-a", q: "trà" },
    });
    expect(failedEditor.meta.totalItems).toBe(0);

    const failedContributor = createFailedStudioPostListData(actor("contributor"), {
      status: null,
      category: null,
      author: "tac-gia-a",
      q: "",
      page: 1,
    });
    expect(failedContributor.filters.author).toBeNull();
    expect(failedContributor.canFilterAuthor).toBe(false);
  });
});

/* -------------------------------------------------------------------------- */
/* Validate form tạo bài mới                                                  */
/* -------------------------------------------------------------------------- */

describe("Validate form tạo bài mới (Zod ở biên server)", () => {
  const CATEGORY_ID = "11111111-1111-4111-8111-111111111111";

  it("hợp lệ: trim các trường, slug rỗng được phép (tự sinh ở server)", () => {
    const result = parseNewStudioPostInput({
      title: "  Trà sữa và mùa đông  ",
      slug: "  ",
      categoryId: CATEGORY_ID,
      dek: "  Một hai câu tóm tắt.  ",
    });
    expect(result).toEqual({
      ok: true,
      value: {
        title: "Trà sữa và mùa đông",
        slug: "",
        categoryId: CATEGORY_ID,
        dek: "Một hai câu tóm tắt.",
      },
    });
  });

  it("từ chối tiêu đề quá ngắn/dài, slug sai định dạng, chuyên mục không phải UUID, mô tả quá dài", () => {
    const cases = [
      [{ title: "ab", categoryId: CATEGORY_ID }, "title"],
      [{ title: "x".repeat(181), categoryId: CATEGORY_ID }, "title"],
      [{ title: "Tiêu đề hợp lệ", slug: "Trà Sữa", categoryId: CATEGORY_ID }, "slug"],
      [{ title: "Tiêu đề hợp lệ", slug: "-a", categoryId: CATEGORY_ID }, "slug"],
      [{ title: "Tiêu đề hợp lệ", categoryId: "khong-phai-uuid" }, "categoryId"],
      [{ title: "Tiêu đề hợp lệ" }, "categoryId"],
      [{ title: "Tiêu đề hợp lệ", categoryId: CATEGORY_ID, dek: "x".repeat(301) }, "dek"],
    ] as const;
    for (const [input, field] of cases) {
      const result = parseNewStudioPostInput(input);
      expect(result.ok, `${field}:${JSON.stringify(input).slice(0, 60)}`).toBe(false);
      if (!result.ok) {
        expect(result.fieldErrors[field], field).toBeTruthy();
        expect(result.message.length).toBeGreaterThan(10);
      }
    }
  });

  it("input không phải object hoặc sai kiểu → lỗi trường tương ứng, không throw", () => {
    const result = parseNewStudioPostInput({ title: 123, slug: null, categoryId: [], dek: {} });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.title).toBeTruthy();
      expect(result.fieldErrors.categoryId).toBeTruthy();
    }
    const empty = parseNewStudioPostInput(undefined);
    expect(empty.ok).toBe(false);
  });
});

/* -------------------------------------------------------------------------- */
/* View SSR                                                                   */
/* -------------------------------------------------------------------------- */

describe("StudioPostsView SSR (P3-03)", () => {
  it("editor+: bộ lọc GET thật trên URL, bảng có cột tác giả, phân trang giữ nguyên bộ lọc", () => {
    const filters = makeFilters({
      status: "draft",
      category: "cong-nghe",
      author: "tac-gia-a",
      q: "trà sữa",
    });
    const data = makeListData({
      filters,
      meta: buildPagination(25, { page: 2, pageSize: 10 }),
      items: [
        makePost({ id: "p-1", title: "Bài nháp của tôi", status: "draft" }),
        makePost({
          id: "p-2",
          title: "Bài đã đăng",
          status: "published",
          href: "/bai-viet/bai-da-dang",
        }),
      ],
    });
    const html = renderToStaticMarkup(<StudioPostsView data={data} />);

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('id="main-content"');
    expect(html).toContain('role="search"');
    expect(html).toContain('action="/studio/bai-viet"');
    expect(html).toContain('method="get"');
    expect(html).toContain('name="q"');
    expect(html).toContain('name="status"');
    expect(html).toContain('name="category"');
    expect(html).toContain('name="author"');
    expect(html).toContain("Tất cả trạng thái");
    expect(html).toContain("Tất cả chuyên mục");
    expect(html).toContain("Tất cả tác giả");
    expect(html).toContain("Tác giả");
    expect(html).toContain("Tác Giả A");
    expect(html).toContain("Công nghệ");
    expect(html).toContain("Bản nháp");
    expect(html).toContain("Bài nháp của tôi");
    expect(html).toContain("Bài đã đăng");
    expect(html).toContain('href="/bai-viet/bai-da-dang"');
    expect(html).toContain('href="/studio/bai-viet/moi"');
    expect(html).toContain("Viết bài mới");
    expect(html).toContain("Hiển thị 11–20 trên tổng 25 bài viết.");
    expect(html).toContain('aria-current="page"');
    expect(html).toContain(
      'href="/studio/bai-viet?q=tr%C3%A0+s%E1%BB%AFa&amp;status=draft&amp;category=cong-nghe&amp;author=tac-gia-a"',
    );
    expect(html).toContain(
      'href="/studio/bai-viet?q=tr%C3%A0+s%E1%BB%AFa&amp;status=draft&amp;category=cong-nghe&amp;author=tac-gia-a&amp;page=3"',
    );
    expect(html).toContain("Xoá bộ lọc");
    expect(html).not.toContain("Không có bài nào khớp bộ lọc");
  });

  it("contributor: không có bộ lọc/cột tác giả, mô tả phạm vi bài của chính mình", () => {
    const data = makeListData({
      filters: makeFilters({ status: "draft" }),
      meta: buildPagination(1, { page: 1, pageSize: 10 }),
      items: [makePost({ title: "Bài nháp của tôi" })],
      authors: [],
      showAuthor: false,
      canFilterAuthor: false,
    });
    const html = renderToStaticMarkup(<StudioPostsView data={data} />);

    expect(html).toContain("do chính bạn tạo");
    expect(html).toContain('name="status"');
    expect(html).toContain('name="category"');
    expect(html).not.toContain('name="author"');
    expect(html).not.toContain("<th scope=\"col\">Tác giả</th>");
    expect(html).not.toContain("Tất cả tác giả");
    expect(html).toContain("Bài nháp của tôi");
    expect(html).not.toContain('name="page"');
  });

  it("trạng thái rỗng chưa có bài: EmptyState Matchi + CTA viết bài đầu tiên", () => {
    const html = renderToStaticMarkup(<StudioPostsView data={makeListData()} />);

    expect(html).toContain("/mascot/matchi-scene-search-empty.svg");
    expect(html).toContain("Chưa có bài viết nào");
    expect(html).toContain("Viết bài đầu tiên");
    expect(html).toContain('href="/studio/bai-viet/moi"');
    expect(html).not.toContain("Không có bài nào khớp bộ lọc");
    expect(html).not.toContain("<table");
    expect(html).not.toContain('aria-current="page"');
  });

  it("rỗng do bộ lọc không khớp: thông báo riêng + nút xoá bộ lọc, không khoe CTA viết bài", () => {
    const html = renderToStaticMarkup(
      <StudioPostsView
        data={makeListData({ filters: makeFilters({ status: "published", q: "khong khop" }) })}
      />,
    );
    expect(html).toContain("/mascot/matchi-scene-search-empty.svg");
    expect(html).toContain("Không có bài nào khớp bộ lọc");
    expect(html).toContain("Xoá bộ lọc");
    expect(html).toContain('href="/studio/bai-viet"');
    expect(html).not.toContain("Chưa có bài viết nào");
    expect(html).not.toContain("Viết bài đầu tiên");
  });

  it("lỗi DB: nói rõ chưa tải được, không bịa empty state hay bảng rỗng", () => {
    const data = makeListData({
      ok: false,
      items: [],
      categories: [],
      authors: [],
    });
    const html = renderToStaticMarkup(<StudioPostsView data={data} />);

    expect(html).toContain("Chưa tải được danh sách bài viết từ cơ sở dữ liệu.");
    expect(html).toContain('href="/studio/bai-viet"');
    expect(html).not.toContain('role="search"');
    expect(html).not.toContain("/mascot/");
    expect(html).not.toContain("Chưa có bài viết nào");
    expect(html).not.toContain("<table");
  });

  it("cờ ?tao=thanh-cong hiện thông báo đã tạo bản nháp, nhắc trạng thái nháp + qua biên tập", () => {
    const html = renderToStaticMarkup(
      <StudioPostsView data={makeListData()} createdNotice />,
    );
    expect(html).toContain("Đã tạo bản nháp mới.");
    expect(html).toContain("Bản nháp");
    expect(html).toContain("qua biên tập");
  });

  it("dữ liệu view không hard-code màu / gọi new Date() / getSession", async () => {
    const { readFileSync } = await import("node:fs");
    const path = await import("node:path");
    const root = process.cwd();
    for (const file of [
      "src/features/studio/posts-view.tsx",
      "src/features/studio/posts-model.ts",
      "src/features/studio/new-post-view.tsx",
      "src/features/studio/new-post-form.tsx",
      "src/features/studio/post-schemas.ts",
      "src/features/studio/posts-queries.ts",
      "src/features/studio/posts-mutations.ts",
      "src/features/studio/post-actions.ts",
      "src/components/studio/post-table.tsx",
    ]) {
      const source = readFileSync(path.join(root, file), "utf8");
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source, file).not.toMatch(/\brgba?\(|\bhsla?\(/);
      expect(source, file).not.toContain("new Date(");
      expect(source, file).not.toContain("getSession(");
    }
  });
});

describe("StudioNewPostView SSR (P3-03)", () => {
  const categories = [
    { id: "c-1", name: "Công nghệ", slug: "cong-nghe" },
    { id: "c-2", name: "Đời sống", slug: "doi-song" },
  ];

  it("form có đủ trường tối thiểu, không có trường trạng thái/tác giả, nêu rõ luôn bắt đầu ở Bản nháp", () => {
    const html = renderToStaticMarkup(
      <StudioNewPostView options={{ ok: true, categories }} />,
    );
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('id="main-content"');
    expect(html).toContain("Viết bài mới");
    expect(html).toContain('name="title"');
    expect(html).toContain('name="slug"');
    expect(html).toContain('name="categoryId"');
    expect(html).toContain('name="dek"');
    expect(html).toContain("Công nghệ");
    expect(html).toContain("Đời sống");
    expect(html).toContain("Tạo bản nháp");
    expect(html).toContain('href="/studio/bai-viet"');
    expect(html).not.toContain('name="status"');
    expect(html).not.toContain('name="authorId"');
    expect(html).not.toContain('name="visibility"');
    expect(html).toContain("chưa xuất bản");
    expect(html).toContain("qua biên tập");
    expect(html).not.toContain('role="alert"');
  });

  it("DB lỗi hoặc chưa có chuyên mục: thông báo thật, không dựng form giả", () => {
    const failed = renderToStaticMarkup(
      <StudioNewPostView options={{ ok: false, categories: [] }} />,
    );
    expect(failed).toContain("Chưa tải được danh sách chuyên mục");
    expect(failed).not.toContain("<form");
    expect(failed).not.toContain('name="title"');

    const empty = renderToStaticMarkup(
      <StudioNewPostView options={{ ok: true, categories: [] }} />,
    );
    expect(empty).toContain("Chưa có chuyên mục nào");
    expect(empty).not.toContain("<form");
    expect(empty).not.toContain("Tạo bản nháp");
  });
});

/* -------------------------------------------------------------------------- */
/* Route nối guard + query + view (mock session/queries)                      */
/* -------------------------------------------------------------------------- */

describe("Route /studio/bai-viet & /studio/bai-viet/moi (P3-03)", () => {
  const editor = {
    id: "u-ed",
    email: "bien-tap@matchanews.example",
    profile: {
      id: "u-ed",
      role: "editor" as const,
      username: "bien_tap_mau",
      displayName: "Biên Tập Mẫu",
      slug: "bien-tap-mau",
    },
  };

  it("route danh sách: guard, parse URL state rồi gọi query, truyền cờ tạo thành công", async () => {
    const calls: unknown[] = [];
    vi.resetModules();
    vi.doMock("@/features/auth/session", () => ({
      requireStudioUser: async () => editor,
      toAuthActor: (value: typeof editor) => ({ id: value.id, role: value.profile.role }),
    }));
    vi.doMock("@/features/studio/posts-queries", () => ({
      listStudioPosts: async (actorArg: unknown, params: unknown) => {
        calls.push({ actor: actorArg, params });
        return makeListData({
          filters: { status: "draft", category: null, author: null, q: "trà" },
        });
      },
    }));

    const page = await import("@/app/studio/bai-viet/page");
    expect(page.dynamic).toBe("force-dynamic");
    expect(page.generateMetadata()).toMatchObject({
      title: "Bài viết · Studio",
      robots: { index: false, follow: false },
    });
    const element = await page.default({
      searchParams: Promise.resolve({
        status: "draft",
        q: "trà",
        category: "khong-co",
        page: "2",
        tao: "thanh-cong",
      }),
    });
    const html = renderToStaticMarkup(element);
    expect(calls).toEqual([
      {
        actor: { id: "u-ed", role: "editor" },
        params: {
          status: "draft",
          category: "khong-co",
          author: null,
          q: "trà",
          page: 2,
        },
      },
    ]);
    expect(html).toContain("Đã tạo bản nháp mới.");
    expect(html).toContain("Bài viết");
  });

  it("route tạo bài mới: guard, chỉ gọi getStudioNewPostOptions và render view", async () => {
    const calls: string[] = [];
    vi.resetModules();
    vi.doMock("@/features/auth/session", () => ({
      requireStudioUser: async () => editor,
      toAuthActor: (value: typeof editor) => ({ id: value.id, role: value.profile.role }),
    }));
    vi.doMock("@/features/studio/posts-queries", () => ({
      getStudioNewPostOptions: async () => {
        calls.push("options");
        return { ok: true, categories: [{ id: "c-1", name: "Công nghệ", slug: "cong-nghe" }] };
      },
    }));

    const page = await import("@/app/studio/bai-viet/moi/page");
    expect(page.dynamic).toBe("force-dynamic");
    expect(page.generateMetadata()).toMatchObject({
      title: "Viết bài mới · Studio",
      robots: { index: false, follow: false },
    });
    const html = renderToStaticMarkup(await page.default());
    expect(calls).toEqual(["options"]);
    expect(html).toContain("Viết bài mới");
    expect(html).toContain("Công nghệ");
    expect(html).toContain("Tạo bản nháp");
  });

  it("contract file route: force-dynamic, guard 2 lớp, không 'use client', route mới không đọc searchParams", async () => {
    const { readFileSync } = await import("node:fs");
    const path = await import("node:path");
    const read = (...parts: string[]) => readFileSync(path.join(process.cwd(), ...parts), "utf8");

    for (const [file, sectionKey] of [
      ["page.tsx", "posts"],
      ["moi/page.tsx", "new-post"],
    ] as const) {
      const source = read("src", "app", "studio", "bai-viet", ...file.split("/"));
      expect(source, file).toContain("export const dynamic = \"force-dynamic\"");
      expect(source, file).toContain("await requireStudioUser()");
      expect(source, file).toContain(`requireStudioSection("${sectionKey}")`);
      expect(source, file).toContain("toAuthActor(user)");
      expect(source, file).toMatch(/guardStudioSection\((?:actor|toAuthActor\(user\)), section\.key\)/);
      expect(source, file).not.toContain('"use client"');
      expect(source, file).not.toContain("getSession(");
      expect(source, file).not.toContain("StudioPlaceholderView");
    }
    const postsRoute = read("src", "app", "studio", "bai-viet", "page.tsx");
    expect(postsRoute).toContain("parseStudioPostListParams");
    expect(postsRoute).toContain("listStudioPosts");
    expect(postsRoute).toContain("<StudioPostsView");
    expect(postsRoute).not.toContain("revalidate");
    const newPostRoute = read("src", "app", "studio", "bai-viet", "moi", "page.tsx");
    expect(newPostRoute).not.toContain("searchParams");
    expect(newPostRoute).toContain("getStudioNewPostOptions");
    expect(newPostRoute).toContain("<StudioNewPostView");

    // Client leaf tạo bài không được import DB/session/Supabase trực tiếp.
    const formSource = read("src", "features", "studio", "new-post-form.tsx");
    expect(formSource.startsWith('"use client";')).toBe(true);
    expect(formSource).not.toMatch(/@\/db|@\/lib\/supabase|@\/features\/auth\/session/);
    const actionSource = read("src", "features", "studio", "post-actions.ts");
    expect(actionSource.startsWith('"use server";')).toBe(true);
    expect(actionSource).toContain("requireStudioUser()");
    expect(actionSource).toContain('can(actor, "post:create")');
    expect(actionSource).toContain("parseNewStudioPostInput");
    expect(actionSource).not.toContain("getSession(");
    expect(actionSource).not.toContain("service_role");
  });
});
