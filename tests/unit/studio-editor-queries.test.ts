import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import { buildStudioPostEditHref, buildStudioPostPreviewHref, createEditorInitialDoc, sanitizeEditorDoc } from "@/features/studio/editor-model";
import type { StudioAutosaveRequest } from "@/features/studio/types";
import { formatDateTime, toSiteIsoString } from "@/lib/date";
import { compileTiptapContent } from "@/lib/editor/compile";
import { normalizeSearchText } from "@/lib/search/normalize";

const POST_ID = "22222222-2222-4222-8222-222222222222";
const UPDATED_AT = new Date("2026-12-20T03:30:00.000Z");
const actor = (role: AuthActor["role"], id = "user-1"): AuthActor => ({ id, role });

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

/* -------------------------------------------------------------------------- */
/* Mock DB cho truy vấn đọc                                                   */
/* -------------------------------------------------------------------------- */

interface ReadDbOptions {
  editableRows?: unknown[];
  mediaRows?: unknown[];
  failEditable?: boolean;
  failMedia?: boolean;
  failGetDb?: boolean;
}

function setupReadDb(options: ReadDbOptions = {}) {
  const state = {
    getDbCalls: 0,
    editableLimit: null as number | null,
    editableWhere: null as unknown,
    mediaLimit: null as number | null,
    mediaWhere: null as unknown,
    mediaOrderByCalls: 0,
  };
  const editableChain = {
    from: () => editableChain,
    innerJoin: () => editableChain,
    leftJoin: () => editableChain,
    where: (where: unknown) => {
      state.editableWhere = where;
      return editableChain;
    },
    limit: async (limit: number) => {
      state.editableLimit = limit;
      if (options.failEditable) throw secretError();
      return options.editableRows ?? [];
    },
  };
  const mediaChain = {
    from: () => mediaChain,
    where: (where: unknown) => {
      state.mediaWhere = where;
      return mediaChain;
    },
    orderBy: () => {
      state.mediaOrderByCalls += 1;
      return mediaChain;
    },
    limit: async (limit: number) => {
      state.mediaLimit = limit;
      if (options.failMedia) throw secretError();
      return options.mediaRows ?? [];
    },
  };
  vi.doMock("@/db", () => ({
    getDb: () => {
      state.getDbCalls += 1;
      if (options.failGetDb) throw secretError();
      return {
        select: (fields: Record<string, unknown>) => {
          const keys = Object.keys(fields);
          if (keys.includes("contentJson")) return editableChain;
          if (keys.includes("mimeType")) return mediaChain;
          throw new Error(`unexpected select: ${keys.join(",")}`);
        },
      };
    },
  }));
  return state;
}

function makeEditableRow(overrides: Record<string, unknown> = {}) {
  return {
    id: POST_ID,
    slug: "bai-nhap-that",
    title: "Bài nháp thật",
    dek: "Mô tả ngắn thật",
    status: "draft",
    authorId: "u-ctv",
    contentJson: {
      type: "doc",
      attrs: { la: "x" },
      content: [
        { type: "heading", attrs: { level: 1, textAlign: "center" }, content: [{ type: "text", text: "Mở đầu" }] },
        { type: "paragraph", content: [{ type: "text", text: "Nội dung thật trong bài." }] },
        { type: "script", content: [{ type: "text", text: "alert(1)" }] },
      ],
    },
    contentVersion: 2,
    updatedAt: UPDATED_AT,
    categoryName: "  Công nghệ ",
    authorName: "  Cộng Tác Viên  ",
    ...overrides,
  };
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/db");
  vi.doUnmock("@/lib/editor/compile");
  vi.doUnmock("@/features/seo/revalidate");
  vi.restoreAllMocks();
});

/* -------------------------------------------------------------------------- */
/* getStudioEditablePost                                                       */
/* -------------------------------------------------------------------------- */

describe("getStudioEditablePost — chỉ trả bài khi có quyền post:edit (P3-04)", () => {
  it("postId không phải UUID: trả null, không chạm DB", async () => {
    const state = setupReadDb();
    const queries = await import("@/features/studio/editor-queries");
    expect(await queries.getStudioEditablePost(actor("editor"), "post-1")).toBeNull();
    expect(state.getDbCalls).toBe(0);
  });

  it("editor: bài draft của người khác vẫn sửa được; trả đúng dữ liệu đã chuẩn hoá, trim tên, href sửa/xem trước", async () => {
    const row = makeEditableRow();
    const state = setupReadDb({ editableRows: [row] });
    const queries = await import("@/features/studio/editor-queries");
    const post = await queries.getStudioEditablePost(actor("editor", "u-ed"), POST_ID);
    expect(post).not.toBeNull();
    expect(post).toMatchObject({
      id: POST_ID,
      slug: "bai-nhap-that",
      title: "Bài nháp thật",
      dek: "Mô tả ngắn thật",
      status: "draft",
      contentVersion: 2,
      categoryName: "Công nghệ",
      authorName: "Cộng Tác Viên",
      updatedAtLabel: formatDateTime(UPDATED_AT),
      updatedAtIso: toSiteIsoString(UPDATED_AT),
      editHref: buildStudioPostEditHref(POST_ID),
      previewHref: buildStudioPostPreviewHref(POST_ID),
    });
    expect(post?.contentJson).toEqual(sanitizeEditorDoc(row.contentJson));
    const heading = post?.contentJson.content?.[0];
    expect(heading?.attrs).toEqual({ level: 2 });
    expect(post?.contentJson.content?.some((node) => node.type === "script")).toBe(false);
    expect(state.editableLimit).toBe(1);
    expect(collectParams(state.editableWhere)).toContain(POST_ID);
  });

  it("editor: bài archived bị từ chối (null)", async () => {
    setupReadDb({ editableRows: [makeEditableRow({ status: "archived" })] });
    const queries = await import("@/features/studio/editor-queries");
    expect(await queries.getStudioEditablePost(actor("editor", "u-ed"), POST_ID)).toBeNull();
  });

  it("contributor/author: chỉ bài của mình ở draft/changes_requested; bài người khác hoặc trạng thái khác → null", async () => {
    const cases: Array<{
      role: AuthActor["role"];
      row: Record<string, unknown>;
      allowed: boolean;
    }> = [
      { role: "contributor", row: { authorId: "u-ctv", status: "draft" }, allowed: true },
      {
        role: "contributor",
        row: { authorId: "u-ctv", status: "changes_requested" },
        allowed: true,
      },
      { role: "contributor", row: { authorId: "u-ctv", status: "in_review" }, allowed: false },
      { role: "contributor", row: { authorId: "u-ctv", status: "published" }, allowed: false },
      { role: "contributor", row: { authorId: "u-khac", status: "draft" }, allowed: false },
      { role: "author", row: { authorId: "u-tg", status: "draft" }, allowed: true },
      { role: "author", row: { authorId: "u-khac", status: "draft" }, allowed: false },
      { role: "author", row: { authorId: "u-tg", status: "published" }, allowed: false },
      { role: "reader", row: { authorId: "u-reader", status: "draft" }, allowed: false },
    ];
    for (const entry of cases) {
      vi.resetModules();
      setupReadDb({ editableRows: [makeEditableRow(entry.row)] });
      const queries = await import("@/features/studio/editor-queries");
      const result = await queries.getStudioEditablePost(
        actor(entry.role, entry.role === "contributor" ? "u-ctv" : entry.role === "author" ? "u-tg" : "u-reader"),
        POST_ID,
      );
      expect(result !== null, `${entry.role}:${String(entry.row.status)}:${String(entry.row.authorId)}`).toBe(
        entry.allowed,
      );
    }
  });

  it("trạng thái lạ → null; dữ liệu thiếu/lỗi: doc rỗng có paragraph, version 1, ngày —, tên null", async () => {
    vi.resetModules();
    setupReadDb({ editableRows: [makeEditableRow({ status: "bogus" })] });
    let queries = await import("@/features/studio/editor-queries");
    expect(await queries.getStudioEditablePost(actor("editor"), POST_ID)).toBeNull();

    vi.resetModules();
    const row = makeEditableRow({
      contentJson: { type: "doc", content: [{ type: "unknown" }] },
      contentVersion: 0,
      updatedAt: new Date("không-hợp-lệ"),
      categoryName: "   ",
      authorName: null,
    });
    setupReadDb({ editableRows: [row] });
    queries = await import("@/features/studio/editor-queries");
    const post = await queries.getStudioEditablePost(actor("editor"), POST_ID);
    expect(post).toMatchObject({
      contentJson: createEditorInitialDoc(row.contentJson),
      contentVersion: 1,
      updatedAtLabel: "—",
      updatedAtIso: "",
      categoryName: null,
      authorName: null,
    });
    expect(post?.contentJson).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
  });

  it("lỗi DB hoặc getDb ném: trả null an toàn, chỉ log tên lỗi (không lộ DSN)", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const options of [{ failEditable: true }, { failGetDb: true }] as const) {
      vi.resetModules();
      setupReadDb(options);
      const queries = await import("@/features/studio/editor-queries");
      expect(await queries.getStudioEditablePost(actor("editor"), POST_ID)).toBeNull();
    }
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] editable post unavailable (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });
});

/* -------------------------------------------------------------------------- */
/* listStudioMediaOptions                                                      */
/* -------------------------------------------------------------------------- */

describe("listStudioMediaOptions — chỉ ảnh active theo quyền media:view (P3-04)", () => {
  it("reader: không có quyền xem media → rỗng, không chạm DB", async () => {
    const state = setupReadDb();
    const queries = await import("@/features/studio/editor-queries");
    expect(await queries.listStudioMediaOptions(actor("reader", "u-reader"))).toEqual({
      ok: true,
      items: [],
    });
    expect(state.getDbCalls).toBe(0);
  });

  it("contributor: kẹp uploader_id = chính mình, lọc active + image/%, giới hạn 60, map dữ liệu thiếu an toàn", async () => {
    const state = setupReadDb({
      mediaRows: [
        {
          id: "m-1",
          url: "/illustrations/cover-ai.svg",
          width: 1600,
          height: 900,
          altText: "Minh hoạ AI",
          caption: "Chú thích",
          credit: "Matcha @ News",
          mimeType: "image/svg+xml",
        },
        {
          id: "m-2",
          url: "/illustrations/cover-life.svg",
          width: 0,
          height: -5,
          altText: null,
          caption: null,
          credit: null,
          mimeType: "image/svg+xml",
        },
      ],
    });
    const queries = await import("@/features/studio/editor-queries");
    const result = await queries.listStudioMediaOptions(actor("contributor", "u-ctv"));
    expect(result).toEqual({
      ok: true,
      items: [
        {
          id: "m-1",
          url: "/illustrations/cover-ai.svg",
          width: 1600,
          height: 900,
          altText: "Minh hoạ AI",
          caption: "Chú thích",
          credit: "Matcha @ News",
          mimeType: "image/svg+xml",
        },
        {
          id: "m-2",
          url: "/illustrations/cover-life.svg",
          width: null,
          height: null,
          altText: "",
          caption: "",
          credit: "",
          mimeType: "image/svg+xml",
        },
      ],
    });
    expect(state.mediaLimit).toBe(60);
    expect(state.mediaOrderByCalls).toBe(1);
    const params = collectParams(state.mediaWhere);
    expect(params).toContain("active");
    expect(params).toContain("image/%");
    expect(params).toContain("u-ctv");
  });

  it("author trở lên: thấy toàn bộ ảnh media (không kẹp uploader_id)", async () => {
    const state = setupReadDb({ mediaRows: [] });
    const queries = await import("@/features/studio/editor-queries");
    expect(await queries.listStudioMediaOptions(actor("author", "u-tg"))).toEqual({
      ok: true,
      items: [],
    });
    const params = collectParams(state.mediaWhere);
    expect(params).toContain("active");
    expect(params).toContain("image/%");
    expect(params).not.toContain("u-tg");
    expect(state.mediaLimit).toBe(60);
  });

  it("lỗi DB: trả { ok: false, items: [] }, chỉ log tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const options of [{ failMedia: true }, { failGetDb: true }] as const) {
      vi.resetModules();
      setupReadDb(options);
      const queries = await import("@/features/studio/editor-queries");
      expect(await queries.listStudioMediaOptions(actor("editor", "u-ed"))).toEqual({
        ok: false,
        items: [],
      });
    }
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] editor media options unavailable (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });
});

/* -------------------------------------------------------------------------- */
/* getStudioPreviewData                                                        */
/* -------------------------------------------------------------------------- */

describe("getStudioPreviewData — luôn compile lại từ JSON ở server (P3-04)", () => {
  it("trả HTML/TOC/từ/phút đọc từ JSON đã làm sạch; không có quyền sửa → null", async () => {
    const row = makeEditableRow();
    setupReadDb({ editableRows: [row] });
    const queries = await import("@/features/studio/editor-queries");
    const data = await queries.getStudioPreviewData(actor("editor", "u-ed"), POST_ID);
    const expected = compileTiptapContent(sanitizeEditorDoc(row.contentJson));
    expect(data).not.toBeNull();
    expect(data?.post.id).toBe(POST_ID);
    expect(data?.html).toBe(expected.html);
    expect(data?.html).toContain('<h2 id="mo-dau">Mở đầu</h2>');
    expect(data?.html).not.toContain("alert(1)");
    expect(data?.toc).toEqual(expected.toc);
    expect(data?.toc).toEqual([{ id: "mo-dau", text: "Mở đầu", level: 2 }]);
    expect(data?.wordCount).toBe(expected.wordCount);
    expect(data?.readingMinutes).toBe(expected.readingMinutes);

    vi.resetModules();
    setupReadDb({ editableRows: [makeEditableRow({ authorId: "u-khac" })] });
    const denied = await import("@/features/studio/editor-queries");
    expect(await denied.getStudioPreviewData(actor("contributor", "u-ctv"), POST_ID)).toBeNull();
  });

  it("nội dung rỗng sau làm sạch vẫn trả preview rỗng an toàn, không ném", async () => {
    setupReadDb({
      editableRows: [makeEditableRow({ contentJson: { type: "doc", content: [{ type: "script" }] } })],
    });
    const queries = await import("@/features/studio/editor-queries");
    const data = await queries.getStudioPreviewData(actor("editor", "u-ed"), POST_ID);
    expect(data).not.toBeNull();
    expect(data?.post.contentJson).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
    expect(data?.html).toBe("<p></p>");
    expect(data?.toc).toEqual([]);
  });

  it("lỗi compile ngoài dự kiến: fallback rỗng an toàn + log tên lỗi; lỗi validate không log ồn", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    setupReadDb({ editableRows: [makeEditableRow()] });
    vi.doMock("@/lib/editor/compile", () => ({
      compileTiptapContent: () => {
        throw new Error("boom-secret-stack");
      },
    }));
    let queries = await import("@/features/studio/editor-queries");
    const failed = await queries.getStudioPreviewData(actor("editor", "u-ed"), POST_ID);
    expect(failed).toMatchObject({ html: "", toc: [], readingMinutes: 0, wordCount: 0 });
    expect(failed?.post.id).toBe(POST_ID);
    let logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] preview compile unavailable (Error)");
    expect(logged).not.toContain("boom-secret-stack");

    vi.resetModules();
    errorSpy.mockClear();
    setupReadDb({ editableRows: [makeEditableRow()] });
    // Sau `resetModules`, phải dùng đúng lớp lỗi của module graph mới để `instanceof` khớp.
    const { TiptapValidationError: FreshTiptapValidationError } = await import("@/lib/editor/schema");
    vi.doMock("@/lib/editor/compile", () => ({
      compileTiptapContent: () => {
        throw new FreshTiptapValidationError(["invalid test"]);
      },
    }));
    queries = await import("@/features/studio/editor-queries");
    const invalid = await queries.getStudioPreviewData(actor("editor", "u-ed"), POST_ID);
    expect(invalid).toMatchObject({ html: "", toc: [], readingMinutes: 0, wordCount: 0 });
    logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toBe("");
  });
});

/* -------------------------------------------------------------------------- */
/* Mock DB cho saveStudioPostDraft                                             */
/* -------------------------------------------------------------------------- */

interface MutationDbOptions {
  existingRows?: unknown[];
  updateRows?: unknown[];
  currentRows?: unknown[];
  failExisting?: boolean;
  failUpdate?: boolean;
  failCurrent?: boolean;
  failGetDb?: boolean;
  revalidateThrows?: boolean;
}

function setupMutationDb(options: MutationDbOptions = {}) {
  const state = {
    getDbCalls: 0,
    existingWhere: null as unknown,
    currentWhere: null as unknown,
    updateSet: null as Record<string, unknown> | null,
    updateWhere: null as unknown,
    returningCalls: 0,
    revalidateCalls: [] as Array<{ postId: string; slug: string }>,
  };
  const existingChain = {
    from: () => existingChain,
    where: (where: unknown) => {
      state.existingWhere = where;
      return existingChain;
    },
    limit: async (limit: number) => {
      expect(limit).toBe(1);
      if (options.failExisting) throw secretError();
      return options.existingRows ?? [];
    },
  };
  const currentChain = {
    from: () => currentChain,
    where: (where: unknown) => {
      state.currentWhere = where;
      return currentChain;
    },
    limit: async (limit: number) => {
      expect(limit).toBe(1);
      if (options.failCurrent) throw secretError();
      return options.currentRows ?? [];
    },
  };
  const updateChain = {
    set: (values: Record<string, unknown>) => {
      state.updateSet = values;
      return updateChain;
    },
    where: (where: unknown) => {
      state.updateWhere = where;
      return updateChain;
    },
    returning: async () => {
      state.returningCalls += 1;
      if (options.failUpdate) throw secretError();
      return options.updateRows ?? [{ contentVersion: 4 }];
    },
  };
  vi.doMock("@/db", () => ({
    getDb: () => {
      state.getDbCalls += 1;
      if (options.failGetDb) throw secretError();
      return {
        select: (fields: Record<string, unknown>) => {
          const keys = Object.keys(fields);
          return keys.includes("excerpt") ? existingChain : currentChain;
        },
        update: () => updateChain,
      };
    },
  }));
  vi.doMock("@/features/seo/revalidate", () => ({
    revalidateAfterPostChange: (input: { postId: string; slug: string }) => {
      state.revalidateCalls.push(input);
      if (options.revalidateThrows) throw secretError();
      return { tags: [], paths: [] };
    },
  }));
  return state;
}

const SAMPLE_DOC = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Mở đầu" }] },
    {
      type: "paragraph",
      content: [{ type: "text", text: "Trà sữa mùa đông ở Hà Nội." }],
    },
  ],
};

const baseInput: StudioAutosaveRequest = {
  postId: POST_ID,
  expectedVersion: 3,
  title: "  Tiêu đề mới  ",
  dek: "  Mô tả mới  ",
  contentJson: SAMPLE_DOC,
};

function makeExistingRow(overrides: Record<string, unknown> = {}) {
  return {
    id: POST_ID,
    slug: "bai-nhap-that",
    title: "Tiêu đề cũ",
    dek: "Mô tả cũ",
    excerpt: "   ",
    status: "draft",
    authorId: "u-ctv",
    contentVersion: 3,
    ...overrides,
  };
}

/* -------------------------------------------------------------------------- */
/* saveStudioPostDraft                                                         */
/* -------------------------------------------------------------------------- */

describe("saveStudioPostDraft — server tự compile, lạc quan content_version, không nhận HTML/quyền từ client (P3-04)", () => {
  it("postId sai: invalid_input, không chạm DB", async () => {
    const state = setupMutationDb();
    const mutations = await import("@/features/studio/editor-mutations");
    expect(await mutations.saveStudioPostDraft(actor("editor"), { ...baseInput, postId: "bad" })).toEqual({
      ok: false,
      error: "invalid_input",
    });
    expect(state.getDbCalls).toBe(0);
  });

  it("bài không tồn tại hoặc trạng thái lạ: not_found, không update", async () => {
    for (const existingRows of [[], [makeExistingRow({ status: "bogus" })]]) {
      vi.resetModules();
      const state = setupMutationDb({ existingRows });
      const mutations = await import("@/features/studio/editor-mutations");
      expect(await mutations.saveStudioPostDraft(actor("editor"), baseInput)).toEqual({
        ok: false,
        error: "not_found",
      });
      expect(state.updateSet).toBeNull();
    }
  });

  it("không đủ quyền sửa: contributor bài người khác / bài published, editor bài archived, reader → forbidden, không update", async () => {
    const cases: Array<{
      role: AuthActor["role"];
      id: string;
      row: Record<string, unknown>;
    }> = [
      { role: "contributor", id: "u-ctv", row: { authorId: "u-khac", status: "draft" } },
      { role: "contributor", id: "u-ctv", row: { authorId: "u-ctv", status: "published" } },
      { role: "author", id: "u-tg", row: { authorId: "u-tg", status: "in_review" } },
      { role: "editor", id: "u-ed", row: { status: "archived" } },
      { role: "reader", id: "u-reader", row: { authorId: "u-reader", status: "draft" } },
    ];
    for (const entry of cases) {
      vi.resetModules();
      const state = setupMutationDb({ existingRows: [makeExistingRow(entry.row)] });
      const mutations = await import("@/features/studio/editor-mutations");
      const result = await mutations.saveStudioPostDraft(actor(entry.role, entry.id), baseInput);
      expect(result, `${entry.role}:${String(entry.row.status)}`).toEqual({
        ok: false,
        error: "forbidden",
      });
      expect(state.updateSet).toBeNull();
    }
  });

  it("nội dung JSON ngoài allowlist: server từ chối invalid_content, không update", async () => {
    vi.resetModules();
    const state = setupMutationDb({ existingRows: [makeExistingRow()] });
    const mutations = await import("@/features/studio/editor-mutations");
    const badDoc = { type: "doc", content: [{ type: "script", content: [{ type: "text", text: "x" }] }] };
    expect(
      await mutations.saveStudioPostDraft(actor("contributor", "u-ctv"), {
        ...baseInput,
        contentJson: badDoc,
      }),
    ).toEqual({ ok: false, error: "invalid_content" });
    expect(state.updateSet).toBeNull();

    vi.resetModules();
    const state2 = setupMutationDb({ existingRows: [makeExistingRow()] });
    const mutations2 = await import("@/features/studio/editor-mutations");
    expect(
      await mutations2.saveStudioPostDraft(actor("contributor", "u-ctv"), {
        ...baseInput,
        contentJson: null,
      }),
    ).toEqual({ ok: false, error: "invalid_content" });
    expect(state2.updateSet).toBeNull();
  });

  it("thành công (bản nháp): trim title/dek, tự compile HTML/TOC/text, excerpt rỗng lấy autoExcerpt, searchText không dấu, lạc quan expectedVersion, không revalidate", async () => {
    const state = setupMutationDb({
      existingRows: [makeExistingRow({ excerpt: "   " })],
      updateRows: [{ contentVersion: 4 }],
    });
    const mutations = await import("@/features/studio/editor-mutations");
    const before = Date.now();
    const result = await mutations.saveStudioPostDraft(actor("contributor", "u-ctv"), baseInput);
    const after = Date.now();
    const compiled = compileTiptapContent(SAMPLE_DOC);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.version).toBe(4);
    expect(result.readingMinutes).toBe(compiled.readingMinutes);
    expect(result.wordCount).toBe(compiled.wordCount);
    const savedAtMs = Date.parse(result.savedAt);
    expect(Number.isNaN(savedAtMs)).toBe(false);
    expect(savedAtMs).toBeGreaterThanOrEqual(before - 1000);
    expect(savedAtMs).toBeLessThanOrEqual(after + 1000);

    const values = state.updateSet ?? {};
    expect(values).toMatchObject({
      title: "Tiêu đề mới",
      dek: "Mô tả mới",
      excerpt: compiled.autoExcerpt,
      contentJson: compiled.doc,
      contentHtml: compiled.html,
      contentText: compiled.contentText,
      toc: compiled.toc,
      readingMinutes: compiled.readingMinutes,
      searchText: normalizeSearchText(`Tiêu đề mới Mô tả mới ${compiled.contentText}`),
    });
    expect(values.contentHtml).toContain('<h2 id="mo-dau">Mở đầu</h2>');
    expect(values.contentJson).toEqual(compiled.doc);
    expect(values.contentUpdatedAt).toBeInstanceOf(Date);
    expect(values.updatedAt).toBeInstanceOf(Date);
    expect(values.contentUpdatedAt).toEqual(values.updatedAt);
    expect(values).toHaveProperty("contentVersion");
    // Không bao giờ ghi các trường quyền/trạng thái từ payload autosave.
    for (const forbidden of [
      "status",
      "authorId",
      "visibility",
      "publishedAt",
      "slug",
      "noindex",
      "editorId",
    ]) {
      expect(values, forbidden).not.toHaveProperty(forbidden);
    }
    expect(Object.keys(values).sort()).toEqual(
      [
        "title",
        "dek",
        "excerpt",
        "contentJson",
        "contentHtml",
        "contentText",
        "toc",
        "readingMinutes",
        "searchText",
        "contentUpdatedAt",
        "updatedAt",
        "contentVersion",
      ].sort(),
    );

    const updateParams = collectParams(state.updateWhere);
    expect(updateParams).toContain(POST_ID);
    expect(updateParams).toContain(3);
    expect(collectParams(state.existingWhere)).toContain(POST_ID);
    expect(state.revalidateCalls).toEqual([]);
    expect(state.returningCalls).toBe(1);
  });

  it("bỏ title/dek khỏi payload: giữ giá trị cũ; excerpt đã có thì giữ nguyên", async () => {
    const state = setupMutationDb({
      existingRows: [
        makeExistingRow({
          title: "Tiêu đề cũ",
          dek: "Mô tả cũ",
          excerpt: "Tóm tắt biên tập đã có.",
        }),
      ],
      updateRows: [{ contentVersion: 4 }],
    });
    const mutations = await import("@/features/studio/editor-mutations");
    const result = await mutations.saveStudioPostDraft(actor("contributor", "u-ctv"), {
      postId: POST_ID,
      expectedVersion: 3,
      contentJson: SAMPLE_DOC,
    });
    expect(result.ok).toBe(true);
    expect(state.updateSet).toMatchObject({
      title: "Tiêu đề cũ",
      dek: "Mô tả cũ",
      excerpt: "Tóm tắt biên tập đã có.",
    });

    vi.resetModules();
    const state2 = setupMutationDb({
      existingRows: [makeExistingRow()],
      updateRows: [{ contentVersion: 4 }],
    });
    const mutations2 = await import("@/features/studio/editor-mutations");
    await mutations2.saveStudioPostDraft(actor("contributor", "u-ctv"), {
      ...baseInput,
      title: "   ",
      dek: "   ",
    });
    expect(state2.updateSet).toMatchObject({ title: "Tiêu đề cũ", dek: "" });
  });

  it("bài đã xuất bản (editor sửa): lưu xong gọi revalidateAfterPostChange; revalidate lỗi không phá kết quả lưu", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let state = setupMutationDb({
      existingRows: [makeExistingRow({ status: "published", authorId: "u-khac", slug: "bai-da-dang" })],
      updateRows: [{ contentVersion: 8 }],
    });
    let mutations = await import("@/features/studio/editor-mutations");
    let result = await mutations.saveStudioPostDraft(actor("editor", "u-ed"), {
      ...baseInput,
      expectedVersion: 7,
    });
    expect(result).toMatchObject({ ok: true, version: 8 });
    expect(state.revalidateCalls).toEqual([{ postId: POST_ID, slug: "bai-da-dang" }]);

    vi.resetModules();
    state = setupMutationDb({
      existingRows: [makeExistingRow({ status: "published", authorId: "u-khac", slug: "bai-da-dang" })],
      updateRows: [{ contentVersion: 8 }],
      revalidateThrows: true,
    });
    mutations = await import("@/features/studio/editor-mutations");
    result = await mutations.saveStudioPostDraft(actor("editor", "u-ed"), {
      ...baseInput,
      expectedVersion: 7,
    });
    expect(result).toMatchObject({ ok: true, version: 8 });
    expect(state.revalidateCalls).toEqual([{ postId: POST_ID, slug: "bai-da-dang" }]);
    expect(errorSpy.mock.calls.flat().join(" ")).toContain("[studio] autosave revalidate failed (Error)");
  });

  it("xung đột phiên bản: update không khớp content_version → không ghi đè, trả conflict kèm currentVersion", async () => {
    const state = setupMutationDb({
      existingRows: [makeExistingRow()],
      updateRows: [],
      currentRows: [{ status: "draft", authorId: "u-ctv", contentVersion: 7 }],
    });
    const mutations = await import("@/features/studio/editor-mutations");
    const result = await mutations.saveStudioPostDraft(actor("contributor", "u-ctv"), baseInput);
    expect(result).toEqual({ ok: false, error: "conflict", currentVersion: 7 });
    expect(state.returningCalls).toBe(1);
    expect(collectParams(state.currentWhere)).toContain(POST_ID);
    expect(state.revalidateCalls).toEqual([]);
  });

  it("xung đột nhưng quyền/trạng thái đã đổi: kiểm lại người sửa và trạng thái sau khi update thất bại", async () => {
    const cases: Array<{
      role: AuthActor["role"];
      id: string;
      currentRows: unknown[];
      error: string;
    }> = [
      {
        role: "contributor",
        id: "u-ctv",
        currentRows: [{ status: "draft", authorId: "u-khac", contentVersion: 7 }],
        error: "forbidden",
      },
      {
        role: "editor",
        id: "u-ed",
        currentRows: [{ status: "archived", authorId: "u-ctv", contentVersion: 7 }],
        error: "forbidden",
      },
      {
        role: "editor",
        id: "u-ed",
        currentRows: [{ status: "draft", authorId: "u-ctv", contentVersion: 7 }].slice(0, 0),
        error: "not_found",
      },
      {
        role: "editor",
        id: "u-ed",
        currentRows: [{ status: "bogus", authorId: "u-ctv", contentVersion: 7 }],
        error: "not_found",
      },
    ];
    for (const entry of cases) {
      vi.resetModules();
      setupMutationDb({
        existingRows: [makeExistingRow()],
        updateRows: [],
        currentRows: entry.currentRows,
      });
      const mutations = await import("@/features/studio/editor-mutations");
      const result = await mutations.saveStudioPostDraft(actor(entry.role, entry.id), baseInput);
      expect(result, entry.error).toEqual({ ok: false, error: entry.error });
    }
  });

  it("lỗi DB ở bất kỳ bước nào: db_error, chỉ log tên lỗi, không lộ DSN/secret", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const optionsList: MutationDbOptions[] = [
      { failExisting: true },
      { failGetDb: true },
      { failUpdate: true },
      { updateRows: [], failCurrent: true },
    ];
    for (const options of optionsList) {
      vi.resetModules();
      setupMutationDb({
        existingRows: [makeExistingRow()],
        ...options,
      });
      const mutations = await import("@/features/studio/editor-mutations");
      expect(await mutations.saveStudioPostDraft(actor("contributor", "u-ctv"), baseInput)).toEqual({
        ok: false,
        error: "db_error",
      });
    }
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] autosave failed (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });
});
