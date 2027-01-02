import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getTableName } from "drizzle-orm";
import type { AuthActor } from "@/features/auth/permissions";
import {
  STUDIO_SEO_SCHEDULE_MAX_DAYS,
  type StudioSeoSaveRequest,
} from "@/features/studio/types";

const POST_ID = "22222222-2222-4222-8222-222222222222";
const COVER_ID = "33333333-3333-4333-8333-333333333333";
const OG_ID = "44444444-4444-4444-8444-444444444444";
const NOW = new Date("2026-12-22T03:00:00.000Z"); // 10:00 giờ Việt Nam
const NOW_ISO = "2026-12-22T10:00:00+07:00";

const LEAD_45_WORDS =
  "Trà sữa mùa đông ở Hà Nội đang trở thành thói quen của nhiều người trẻ mỗi khi gió lạnh tràn về. Quán nhỏ trong ngõ phố cổ luôn đông khách từ sáng sớm bởi hương trà ấm áp và vị ngọt dịu vừa phải.";
const VALID_DESCRIPTION =
  "Trà sữa mùa đông ở Hà Nội được nhiều bạn trẻ yêu thích bởi vị ấm, dễ uống. Dưới đây là kinh nghiệm chọn quán ngon, topping phù hợp và cách giữ ấm khi dạo phố.";

const READY_CONTENT = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: LEAD_45_WORDS }] },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Mục chính" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Xem " },
        {
          type: "text",
          text: "bài một",
          marks: [{ type: "link", attrs: { href: "/bai-viet/a" } }],
        },
        { type: "text", text: ", " },
        {
          type: "text",
          text: "bài hai",
          marks: [{ type: "link", attrs: { href: "/bai-viet/b" } }],
        },
        { type: "text", text: " và " },
        {
          type: "text",
          text: "chuyên mục",
          marks: [{ type: "link", attrs: { href: "/chu-de/cong-nghe" } }],
        },
        { type: "text", text: "." },
      ],
    },
  ],
};

const NOT_READY_CONTENT = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Bài quá ngắn." }] }],
};

const actor = (role: AuthActor["role"], id = "u-ctv"): AuthActor => ({ id, role });

function makeExisting(overrides: Record<string, unknown> = {}) {
  return {
    id: POST_ID,
    slug: "slug-cu",
    title: "Trà sữa mùa đông Hà Nội",
    dek: "Mô tả ngắn",
    excerpt: "Trích đoạn",
    status: "draft",
    authorId: "u-ctv",
    primaryCategoryId: "cat-1",
    contentJson: READY_CONTENT,
    publishedAt: null,
    scheduledFor: null,
    updatedAt: new Date("2026-12-20T03:00:00.000Z"),
    categorySlug: "cong-nghe",
    authorName: "Nguyễn An",
    authorBio: "Phóng viên ẩm thực.",
    ...overrides,
  };
}

function makeMediaRow(overrides: Record<string, unknown> = {}) {
  return {
    id: COVER_ID,
    url: "https://cdn.example.com/cover.webp",
    altText: "Ảnh bìa trà sữa",
    status: "active",
    mimeType: "image/webp",
    uploaderId: "u-ctv",
    ...overrides,
  };
}

const OG_ROW = makeMediaRow({
  id: OG_ID,
  url: "https://cdn.example.com/og.webp",
  altText: "Ảnh OG trà sữa",
});

function makeInput(overrides: Partial<StudioSeoSaveRequest> = {}): StudioSeoSaveRequest {
  return {
    postId: POST_ID,
    slug: "slug-cu",
    seoTitle: "Trà sữa mùa đông Hà Nội",
    seoDescription: VALID_DESCRIPTION,
    focusKeyword: "trà sữa mùa đông",
    secondaryKeywords: ["Hà Nội"],
    articleType: "explainer",
    keyTakeaways: ["Ý một", "Ý hai", "Ý ba"],
    sources: [
      {
        title: "Báo A",
        url: "https://example.com/a",
        publisher: "Báo A",
        accessedAt: "2026-12-20",
      },
      {
        title: "Tạp chí B",
        url: "https://example.org/b",
        publisher: "",
        accessedAt: "2026-12-21",
      },
    ],
    faq: [{ question: "Uống nóng hay lạnh?", answer: "Uống nóng là phổ biến nhất." }],
    canonicalUrl: "",
    noindex: false,
    coverMediaId: COVER_ID,
    ogMediaId: OG_ID,
    scheduledForLocal: "",
    ...overrides,
  };
}

/** Gom các tham số bind trong SQL của Drizzle để kiểm tra điều kiện WHERE thực tế. */
function collectParams(node: unknown, out: unknown[] = []): unknown[] {
  if (typeof node === "string" || typeof node === "number" || typeof node === "boolean") {
    out.push(node);
    return out;
  }
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const item of node) collectParams(item, out);
    return out;
  }
  const record = node as { value?: unknown; queryChunks?: unknown[] };
  if (Array.isArray(record.queryChunks)) {
    for (const chunk of record.queryChunks) collectParams(chunk, out);
    return out;
  }
  if ("value" in record) collectParams(record.value, out);
  return out;
}

interface MutationSetupOptions {
  existingRows?: unknown[];
  existingError?: unknown;
  mediaRows?: unknown[] | null;
  mediaError?: unknown;
  slugTakenRows?: unknown[];
  slugTakenError?: unknown;
  transactionError?: unknown;
  updateReturning?: unknown[];
  revalidateError?: unknown;
  getDbError?: unknown;
}

interface SelectRecord {
  kind: string;
  table: string;
  whereParams: unknown[];
  limit: number;
}

interface UpdateRecord {
  table: string;
  values: Record<string, unknown>;
  params: unknown[];
}

interface DeleteRecord {
  table: string;
  params: unknown[];
}

interface InsertRecord {
  table: string;
  values: Record<string, unknown>;
  onConflict?: unknown;
}

function setupMutation(options: MutationSetupOptions = {}) {
  const state = {
    getDbCalls: 0,
    selects: [] as SelectRecord[],
    transactionCalled: 0,
    updateCalls: [] as UpdateRecord[],
    deleteCalls: [] as DeleteRecord[],
    insertCalls: [] as InsertRecord[],
    revalidateCalls: [] as Array<{ postId: string; slug: string }>,
  };

  const select = (fields: Record<string, unknown>) => {
    const keys = Object.keys(fields);
    let kind: string;
    if (keys.includes("categorySlug")) kind = "existing";
    else if (keys.includes("mimeType")) kind = "media";
    else if (keys.length === 1 && keys[0] === "id") kind = "slugTaken";
    else kind = "unknown";

    const record: SelectRecord = { kind, table: "", whereParams: [], limit: 0 };
    state.selects.push(record);
    const chain = {
      from: (table: unknown) => {
        record.table = getTableName(table as never);
        return chain;
      },
      innerJoin: () => chain,
      leftJoin: () => chain,
      where: (where: unknown) => {
        record.whereParams = collectParams(where);
        return chain;
      },
      limit: async (limit: number) => {
        record.limit = limit;
        if (kind === "existing") {
          if (options.existingError !== undefined) throw options.existingError;
          return options.existingRows ?? [makeExisting()];
        }
        if (kind === "media") {
          if (options.mediaError !== undefined) throw options.mediaError;
          if (options.mediaRows === null) return [];
          return options.mediaRows ?? [makeMediaRow(), OG_ROW];
        }
        if (kind === "slugTaken") {
          if (options.slugTakenError !== undefined) throw options.slugTakenError;
          return options.slugTakenRows ?? [];
        }
        return [];
      },
    };
    return chain;
  };

  const transaction = async (callback: (tx: unknown) => Promise<void>) => {
    state.transactionCalled += 1;
    if (options.transactionError !== undefined) throw options.transactionError;
    const tx = {
      update(table: unknown) {
        let pendingValues: Record<string, unknown> = {};
        return {
          set(values: Record<string, unknown>) {
            pendingValues = values;
            return {
              where(where: unknown) {
                state.updateCalls.push({
                  table: getTableName(table as never),
                  values: pendingValues,
                  params: collectParams(where),
                });
                return {
                  returning: async () => options.updateReturning ?? [{ id: POST_ID }],
                  then: (
                    onFulfilled?: (value: unknown) => unknown,
                    onRejected?: (reason: unknown) => unknown,
                  ) => Promise.resolve(undefined).then(onFulfilled, onRejected),
                };
              },
            };
          },
        };
      },
      delete(table: unknown) {
        return {
          where: async (where: unknown) => {
            state.deleteCalls.push({
              table: getTableName(table as never),
              params: collectParams(where),
            });
          },
        };
      },
      insert(table: unknown) {
        return {
          values: (values: Record<string, unknown>) => {
            const record: InsertRecord = {
              table: getTableName(table as never),
              values,
            };
            state.insertCalls.push(record);
            return {
              onConflictDoUpdate: async (config: unknown) => {
                record.onConflict = config;
              },
              then: (
                onFulfilled?: (value: unknown) => unknown,
                onRejected?: (reason: unknown) => unknown,
              ) => Promise.resolve(undefined).then(onFulfilled, onRejected),
            };
          },
        };
      },
    };
    await callback(tx);
  };

  const getDb = () => {
    state.getDbCalls += 1;
    if (options.getDbError !== undefined) throw options.getDbError;
    return { select, transaction };
  };

  vi.resetModules();
  vi.doMock("@/db", () => ({ getDb }));
  vi.doMock("@/features/seo/revalidate", () => ({
    revalidateAfterPostChange: (input: { postId: string; slug: string }) => {
      state.revalidateCalls.push(input);
      if (options.revalidateError !== undefined) throw options.revalidateError;
    },
  }));

  return state;
}

async function load() {
  return import("@/features/studio/seo-mutations");
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.resetModules();
  vi.doUnmock("@/db");
  vi.doUnmock("@/features/seo/revalidate");
  vi.restoreAllMocks();
});

describe("saveStudioPostSeo — validate sớm, không chạm DB (P3-06)", () => {
  it("postId/slug/canonical/ngày nguồn/FAQ sai → invalid_input kèm fieldErrors, không gọi getDb", async () => {
    const state = setupMutation();
    const { saveStudioPostSeo } = await load();

    const badIds = await saveStudioPostSeo(actor("editor"), makeInput({ postId: "bad" }));
    expect(badIds).toEqual({ ok: false, error: "invalid_input" });

    for (const slug of ["", "Slug Sai", "tra_sua", "a".repeat(71)]) {
      const result = await saveStudioPostSeo(actor("editor"), makeInput({ slug }));
      expect(result.ok, slug).toBe(false);
      if (result.ok) continue;
      expect(result.error).toBe("invalid_input");
      expect(result.message).toContain("Slug chưa hợp lệ");
      expect(result.fieldErrors?.slug).toBeTruthy();
    }

    const badCanonical = await saveStudioPostSeo(
      actor("editor"),
      makeInput({ canonicalUrl: "javascript:alert(1)" }),
    );
    expect(badCanonical.ok).toBe(false);
    if (!badCanonical.ok) {
      expect(badCanonical.error).toBe("invalid_input");
      expect(badCanonical.message).toContain("Canonical không hợp lệ");
      expect(badCanonical.fieldErrors?.canonicalUrl).toBeTruthy();
    }

    for (const accessedAt of ["2026-02-31", "20/12/2026", "2026-12-20T00:00"]) {
      const result = await saveStudioPostSeo(
        actor("editor"),
        makeInput({
          sources: [{ title: "A", url: "https://example.com/a", publisher: "", accessedAt }],
        }),
      );
      expect(result.ok, accessedAt).toBe(false);
      if (result.ok) continue;
      expect(result.error).toBe("invalid_input");
      expect(result.fieldErrors?.sources).toBeTruthy();
    }

    for (const faq of [
      [{ question: "Hỏi?", answer: "  " }],
      [{ question: "  ", answer: "Đáp." }],
    ]) {
      const result = await saveStudioPostSeo(actor("editor"), makeInput({ faq }));
      expect(result.ok, JSON.stringify(faq)).toBe(false);
      if (result.ok) continue;
      expect(result.error).toBe("invalid_input");
      expect(result.message).toContain("câu hỏi thường gặp");
      expect(result.fieldErrors?.faq).toBeTruthy();
    }

    expect(state.getDbCalls).toBe(0);
    expect(state.selects).toEqual([]);
    expect(state.transactionCalled).toBe(0);
  });
});

describe("saveStudioPostSeo — tra bài, quyền và media", () => {
  it("không tìm thấy bài hoặc status lạ → not_found, không transaction", async () => {
    for (const existingRows of [[], [makeExisting({ status: "bogus" })]]) {
      const state = setupMutation({ existingRows });
      const { saveStudioPostSeo } = await load();
      expect(await saveStudioPostSeo(actor("editor"), makeInput())).toEqual({
        ok: false,
        error: "not_found",
      });
      expect(state.selects).toHaveLength(1);
      expect(state.selects[0]).toMatchObject({ kind: "existing", table: "posts", limit: 1 });
      expect(state.selects[0]?.whereParams).toContain(POST_ID);
      expect(state.transactionCalled).toBe(0);
    }
  });

  it("phân quyền post:edit ở server: contributor không sửa bài người khác/bài đã publish; archived bị chặn", async () => {
    const forbiddenCases: Array<{
      actor: AuthActor;
      existing: Record<string, unknown>;
      label: string;
    }> = [
      {
        actor: actor("contributor", "u-khac"),
        existing: { authorId: "u-ctv", status: "draft" },
        label: "contributor sửa bài người khác",
      },
      {
        actor: actor("contributor", "u-ctv"),
        existing: { authorId: "u-ctv", status: "published" },
        label: "contributor sửa bài đã publish của mình",
      },
      {
        actor: actor("contributor", "u-ctv"),
        existing: { authorId: "u-ctv", status: "in_review" },
        label: "contributor sửa bài đang chờ duyệt",
      },
      {
        actor: actor("editor", "u-editor"),
        existing: { authorId: "u-ctv", status: "archived" },
        label: "editor sửa bài đã lưu trữ",
      },
      {
        actor: actor("reader", "u-reader"),
        existing: { authorId: "u-reader", status: "draft" },
        label: "reader",
      },
    ];
    for (const { actor: who, existing, label } of forbiddenCases) {
      const state = setupMutation({ existingRows: [makeExisting(existing)] });
      const { saveStudioPostSeo } = await load();
      const result = await saveStudioPostSeo(who, makeInput());
      expect(result, label).toEqual({ ok: false, error: "forbidden" });
      expect(state.selects.map((item) => item.kind), label).toEqual(["existing"]);
      expect(state.transactionCalled, label).toBe(0);
    }
  });

  it("author sửa bài draft của mình được; status changes_requested cũng được", async () => {
    for (const status of ["draft", "changes_requested"]) {
      const state = setupMutation({
        existingRows: [makeExisting({ authorId: "u-author", status })],
      });
      const { saveStudioPostSeo } = await load();
      const result = await saveStudioPostSeo(actor("author", "u-author"), makeInput());
      expect(result.ok, status).toBe(true);
      expect(state.transactionCalled, status).toBe(1);
      const set = state.updateCalls[0]?.values ?? {};
      expect(set, status).not.toHaveProperty("status");
    }
  });

  it("media bìa/OG: chặn ảnh thiếu, archived, không phải ảnh, ngoài quyền xem; không transaction", async () => {
    const baseRows = [makeMediaRow(), OG_ROW];
    const cases: Array<{
      label: string;
      input: Partial<StudioSeoSaveRequest>;
      mediaRows: unknown[];
      who?: AuthActor;
      field: "coverMediaId" | "ogMediaId";
    }> = [
      {
        label: "cover không tồn tại",
        input: { coverMediaId: COVER_ID },
        mediaRows: [OG_ROW],
        field: "coverMediaId",
      },
      {
        label: "cover archived",
        input: { coverMediaId: COVER_ID },
        mediaRows: [makeMediaRow({ status: "archived" }), OG_ROW],
        field: "coverMediaId",
      },
      {
        label: "cover không phải ảnh",
        input: { coverMediaId: COVER_ID },
        mediaRows: [makeMediaRow({ mimeType: "application/pdf" }), OG_ROW],
        field: "coverMediaId",
      },
      {
        label: "contributor dùng ảnh người khác",
        input: { coverMediaId: COVER_ID },
        mediaRows: [makeMediaRow({ uploaderId: "u-khac" }), OG_ROW],
        field: "coverMediaId",
      },
      {
        label: "og thiếu",
        input: { ogMediaId: OG_ID },
        mediaRows: [makeMediaRow()],
        field: "ogMediaId",
      },
      {
        label: "og archived",
        input: { ogMediaId: OG_ID },
        mediaRows: [makeMediaRow(), makeMediaRow({ ...OG_ROW, status: "archived" })],
        field: "ogMediaId",
      },
    ];
    for (const testCase of cases) {
      const state = setupMutation({ mediaRows: testCase.mediaRows });
      const { saveStudioPostSeo } = await load();
      const result = await saveStudioPostSeo(testCase.who ?? actor("contributor"), makeInput(testCase.input));
      expect(result.ok, testCase.label).toBe(false);
      if (result.ok) continue;
      expect(result.error, testCase.label).toBe("invalid_media");
      expect(result.fieldErrors?.[testCase.field], testCase.label).toBeTruthy();
      expect(state.transactionCalled, testCase.label).toBe(0);
      const mediaSelect = state.selects.find((item) => item.kind === "media");
      expect(mediaSelect?.limit, testCase.label).toBe(new Set([COVER_ID, OG_ID]).size);
      expect(mediaSelect?.whereParams, testCase.label).toEqual(
        expect.arrayContaining([COVER_ID, OG_ID]),
      );
    }

    // Author xem được ảnh của người khác.
    const authorState = setupMutation({
      existingRows: [makeExisting({ authorId: "u-author" })],
      mediaRows: [makeMediaRow({ uploaderId: "u-khac" }), makeMediaRow({ ...OG_ROW, uploaderId: "u-khac" })],
    });
    const { saveStudioPostSeo } = await load();
    const authorResult = await saveStudioPostSeo(actor("author", "u-author"), makeInput());
    expect(authorResult.ok).toBe(true);
    expect(authorState.transactionCalled).toBe(1);

    // Bỏ trống cả hai ảnh → không truy vấn media; bản ghi lưu null.
    const noMediaState = setupMutation();
    const { saveStudioPostSeo: save2 } = await load();
    const noMedia = await save2(
      actor("editor"),
      makeInput({ coverMediaId: "", ogMediaId: "" }),
    );
    expect(noMedia.ok).toBe(true);
    expect(noMediaState.selects.some((item) => item.kind === "media")).toBe(false);
    expect(noMediaState.updateCalls[0]?.values).toMatchObject({
      coverMediaId: null,
      ogMediaId: null,
    });

    // Chọn cùng một ảnh cho bìa và OG → dedupe id truy vấn.
    const sameState = setupMutation({ mediaRows: [makeMediaRow()] });
    const { saveStudioPostSeo: save3 } = await load();
    const same = await save3(actor("editor"), makeInput({ ogMediaId: COVER_ID }));
    expect(same.ok).toBe(true);
    const mediaSelect = sameState.selects.find((item) => item.kind === "media");
    expect(mediaSelect?.limit).toBe(1);
    expect(mediaSelect?.whereParams).toContain(COVER_ID);
    expect(mediaSelect?.whereParams).not.toContain(OG_ID);
    expect(baseRows).toHaveLength(2);
  });
});

describe("saveStudioPostSeo — slug, redirect 301 và audit", () => {
  it("draft đổi slug: không tạo redirect, kiểm trùng slug, không revalidate, audit ghi slugChanged", async () => {
    const state = setupMutation({ existingRows: [makeExisting({ slug: "slug-cu", status: "draft" })] });
    const { saveStudioPostSeo } = await load();
    const result = await saveStudioPostSeo(
      actor("editor", "u-editor"),
      makeInput({ slug: "slug-moi" }),
    );
    expect(result).toMatchObject({
      ok: true,
      slug: "slug-moi",
      previousSlug: "slug-cu",
      slugChanged: true,
      redirectCreated: false,
    });
    expect(state.selects.map((item) => item.kind)).toEqual(["existing", "media", "slugTaken"]);
    const slugSelect = state.selects.find((item) => item.kind === "slugTaken");
    expect(slugSelect).toMatchObject({ table: "posts", limit: 1 });
    expect(slugSelect?.whereParams).toEqual(expect.arrayContaining(["slug-moi", POST_ID]));
    expect(state.transactionCalled).toBe(1);
    expect(state.deleteCalls).toEqual([]);
    expect(state.updateCalls.filter((call) => call.table === "seo_redirects")).toEqual([]);
    expect(state.insertCalls.filter((call) => call.table === "seo_redirects")).toEqual([]);
    expect(state.revalidateCalls).toEqual([]);
    const audit = state.insertCalls.find((call) => call.table === "audit_logs");
    expect(audit?.values).toMatchObject({
      actorId: "u-editor",
      action: "post.seo_update",
      entityType: "post",
      entityId: POST_ID,
      meta: {
        slugChanged: true,
        previousSlug: "slug-cu",
        slug: "slug-moi",
        redirectCreated: false,
        noindex: false,
        scheduled: false,
      },
    });
    expect(state.updateCalls).toHaveLength(1);
    expect(state.updateCalls[0]?.table).toBe("posts");
    expect(state.updateCalls[0]?.params).toContain(POST_ID);
  });

  it("bài đã publish đổi slug: tạo redirect 301, gộp chuỗi cũ, xoá redirect trùng slug mới, revalidate cả slug cũ", async () => {
    const state = setupMutation({
      existingRows: [
        makeExisting({
          slug: "slug-cu",
          status: "published",
          publishedAt: new Date("2026-12-01T00:00:00.000Z"),
        }),
      ],
    });
    const { saveStudioPostSeo } = await load();
    const result = await saveStudioPostSeo(
      actor("editor", "u-editor"),
      makeInput({ slug: "slug-moi" }),
    );
    expect(result).toMatchObject({
      ok: true,
      slug: "slug-moi",
      previousSlug: "slug-cu",
      slugChanged: true,
      redirectCreated: true,
    });

    expect(state.deleteCalls).toHaveLength(1);
    expect(state.deleteCalls[0]?.table).toBe("seo_redirects");
    expect(state.deleteCalls[0]?.params).toContain("/bai-viet/slug-moi");

    const redirectUpdates = state.updateCalls.filter((call) => call.table === "seo_redirects");
    expect(redirectUpdates).toHaveLength(1);
    expect(redirectUpdates[0]?.values).toEqual({ toPath: "/bai-viet/slug-moi" });
    expect(redirectUpdates[0]?.params).toContain("/bai-viet/slug-cu");

    const redirectInsert = state.insertCalls.find((call) => call.table === "seo_redirects");
    expect(redirectInsert?.values).toEqual({
      fromPath: "/bai-viet/slug-cu",
      toPath: "/bai-viet/slug-moi",
      statusCode: "301",
      createdBy: "u-editor",
      note: "Đổi slug bài viết đã xuất bản",
    });
    expect(redirectInsert?.onConflict).toBeTruthy();

    expect(state.revalidateCalls).toEqual([
      { postId: POST_ID, slug: "slug-moi" },
      { postId: POST_ID, slug: "slug-cu" },
    ]);
    const audit = state.insertCalls.find((call) => call.table === "audit_logs");
    expect(audit?.values.meta).toMatchObject({
      slugChanged: true,
      redirectCreated: true,
    });
  });

  it("bài publish giữ nguyên slug: không kiểm trùng/tra redirect, vẫn revalidate 1 lần", async () => {
    const state = setupMutation({
      existingRows: [
        makeExisting({
          slug: "slug-cu",
          status: "published",
          publishedAt: new Date("2026-12-01T00:00:00.000Z"),
        }),
      ],
    });
    const { saveStudioPostSeo } = await load();
    const result = await saveStudioPostSeo(actor("editor"), makeInput({ slug: "slug-cu" }));
    expect(result).toMatchObject({
      ok: true,
      slug: "slug-cu",
      previousSlug: "slug-cu",
      slugChanged: false,
      redirectCreated: false,
    });
    expect(state.selects.some((item) => item.kind === "slugTaken")).toBe(false);
    expect(state.deleteCalls).toEqual([]);
    expect(state.insertCalls.some((call) => call.table === "seo_redirects")).toBe(false);
    expect(state.revalidateCalls).toEqual([{ postId: POST_ID, slug: "slug-cu" }]);
  });

  it("draft có publishedAt cũ (đã từng publish) đổi slug vẫn tạo redirect nhưng không revalidate", async () => {
    const state = setupMutation({
      existingRows: [
        makeExisting({
          slug: "slug-cu",
          status: "draft",
          publishedAt: new Date("2026-12-01T00:00:00.000Z"),
        }),
      ],
    });
    const { saveStudioPostSeo } = await load();
    const result = await saveStudioPostSeo(actor("editor"), makeInput({ slug: "slug-moi" }));
    expect(result).toMatchObject({ ok: true, slugChanged: true, redirectCreated: true });
    expect(state.insertCalls.some((call) => call.table === "seo_redirects")).toBe(true);
    expect(state.revalidateCalls).toEqual([]);
  });

  it("slug trùng bài khác → slug_taken kèm fieldErrors.slug, không transaction", async () => {
    const state = setupMutation({ slugTakenRows: [{ id: "post-khac" }] });
    const { saveStudioPostSeo } = await load();
    const result = await saveStudioPostSeo(actor("editor"), makeInput({ slug: "da-co" }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("slug_taken");
    expect(result.message).toContain("Slug này đã được dùng");
    expect(result.fieldErrors?.slug).toBeTruthy();
    expect(state.transactionCalled).toBe(0);
  });

  it("unique violation (kể cả bọc trong cause) → slug_taken; lỗi DB khác → db_error chỉ log tên lỗi", async () => {
    const uniqueError = Object.assign(new Error("duplicate key"), { code: "23505" });
    const stateUnique = setupMutation({ transactionError: uniqueError });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { saveStudioPostSeo } = await load();
    const unique = await saveStudioPostSeo(actor("editor"), makeInput({ slug: "da-co" }));
    expect(unique.ok).toBe(false);
    if (!unique.ok) {
      expect(unique.error).toBe("slug_taken");
      expect(unique.fieldErrors?.slug).toBeTruthy();
    }
    expect(stateUnique.transactionCalled).toBe(1);
    expect(errorSpy).not.toHaveBeenCalled();

    const nestedUnique = Object.assign(new Error("outer"), {
      cause: Object.assign(new Error("inner"), { code: "23505" }),
    });
    const stateNested = setupMutation({ transactionError: nestedUnique });
    const { saveStudioPostSeo: saveNested } = await load();
    const nested = await saveNested(actor("editor"), makeInput({ slug: "da-co" }));
    expect(nested.ok).toBe(false);
    if (!nested.ok) expect(nested.error).toBe("slug_taken");
    expect(stateNested.transactionCalled).toBe(1);

    const secret = new Error("postgres://user:secret@example.invalid/db");
    const stateFail = setupMutation({ transactionError: secret });
    const { saveStudioPostSeo: saveFail } = await load();
    const failed = await saveFail(actor("editor"), makeInput({ slug: "da-co" }));
    expect(failed).toEqual({ ok: false, error: "db_error" });
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] seo update failed (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
    expect(stateFail.transactionCalled).toBe(1);
  });

  it("lỗi đọc DB (getDb/select/media/slug) → db_error chỉ log tên lỗi, không lộ secret", async () => {
    const secret = new Error("postgres://user:secret@example.invalid/db");
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const options of [
      { getDbError: secret },
      { existingError: secret },
      { mediaError: secret },
      { slugTakenError: secret },
    ]) {
      setupMutation(options);
      const { saveStudioPostSeo } = await load();
      const result = await saveStudioPostSeo(
        actor("editor"),
        makeInput(options.slugTakenError ? { slug: "slug-moi" } : {}),
      );
      expect(result).toEqual({ ok: false, error: "db_error" });
    }
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] seo update failed (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });

  it("revalidate lỗi sau khi đã ghi bài published: vẫn trả thành công, chỉ log tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("revalidate secret https://internal.example");
    const state = setupMutation({
      existingRows: [
        makeExisting({
          slug: "slug-cu",
          status: "published",
          publishedAt: new Date("2026-12-01T00:00:00.000Z"),
        }),
      ],
      revalidateError: secret,
    });
    const { saveStudioPostSeo } = await load();
    const result = await saveStudioPostSeo(actor("editor"), makeInput({ slug: "slug-moi" }));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.redirectCreated).toBe(true);
    expect(state.revalidateCalls.length).toBe(1);
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] seo revalidate failed (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("internal.example");
  });
});

describe("saveStudioPostSeo — chuẩn hoá dữ liệu và cột cập nhật", () => {
  it("trim/dedupe/filter/làm sạch canonical/ngày nguồn + không đổi status/author/contentVersion/contentJson", async () => {
    const state = setupMutation();
    const { saveStudioPostSeo } = await load();
    const result = await saveStudioPostSeo(
      actor("editor", "u-editor"),
      makeInput({
        seoTitle: "  Tiêu đề SEO  ",
        seoDescription: `  ${VALID_DESCRIPTION}  `,
        focusKeyword: "  trà sữa mùa đông  ",
        secondaryKeywords: ["  Hà Nội  ", "hà nội", "  ", "mùa lạnh", "x", "y", "z"],
        keyTakeaways: ["  Ý một  ", "   ", "Ý hai", "Ý ba", "Ý bốn", "Ý năm", "Ý sáu"],
        sources: [
          { title: "", url: "", publisher: "", accessedAt: "" },
          {
            title: "  Báo A  ",
            url: "  https://example.com/a  ",
            publisher: "  ",
            accessedAt: "  2026-12-20  ",
          },
          { title: "Chỉ tên", url: "", publisher: "", accessedAt: "" },
        ],
        faq: [
          { question: "", answer: "" },
          { question: "  Hỏi?  ", answer: "  Đáp.  " },
        ],
        canonicalUrl: "  https://matchanews.example/bai-viet/slug-cu/?utm_source=fb&utm_medium=x#top  ",
        noindex: true,
        coverMediaId: `  ${COVER_ID}  `,
        ogMediaId: `  ${OG_ID}  `,
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.canonicalUrl).toBe("https://matchanews.example/bai-viet/slug-cu");
    expect(result.normalized).toEqual({
      slug: "slug-cu",
      seoTitle: "Tiêu đề SEO",
      seoDescription: VALID_DESCRIPTION,
      focusKeyword: "trà sữa mùa đông",
      secondaryKeywords: ["Hà Nội", "mùa lạnh", "x", "y", "z"],
      articleType: "explainer",
      keyTakeaways: ["Ý một", "Ý hai", "Ý ba", "Ý bốn", "Ý năm"],
      sources: [
        {
          title: "Báo A",
          url: "https://example.com/a",
          publisher: "",
          accessedAt: "2026-12-20",
        },
        { title: "Chỉ tên", url: "", publisher: "", accessedAt: "" },
      ],
      faq: [{ question: "Hỏi?", answer: "Đáp." }],
      canonicalUrl: "https://matchanews.example/bai-viet/slug-cu",
      noindex: true,
      coverMediaId: COVER_ID,
      ogMediaId: OG_ID,
      scheduledForLocal: "",
    });

    expect(state.updateCalls).toHaveLength(1);
    const set = state.updateCalls[0]?.values ?? {};
    expect(set).toEqual({
      slug: "slug-cu",
      seoTitle: "Tiêu đề SEO",
      seoDescription: VALID_DESCRIPTION,
      focusKeyword: "trà sữa mùa đông",
      secondaryKeywords: ["Hà Nội", "mùa lạnh", "x", "y", "z"],
      articleType: "explainer",
      keyTakeaways: [
        { text: "Ý một" },
        { text: "Ý hai" },
        { text: "Ý ba" },
        { text: "Ý bốn" },
        { text: "Ý năm" },
      ],
      sources: [
        {
          title: "Báo A",
          url: "https://example.com/a",
          accessed_at: "2026-12-20T00:00:00+07:00",
        },
        { title: "Chỉ tên", url: "" },
      ],
      faq: [{ question: "Hỏi?", answer: "Đáp." }],
      canonicalUrl: "https://matchanews.example/bai-viet/slug-cu",
      noindex: true,
      coverMediaId: COVER_ID,
      ogMediaId: OG_ID,
      scheduledFor: null,
      updatedAt: NOW,
    });
    for (const forbiddenColumn of [
      "status",
      "authorId",
      "contentVersion",
      "contentJson",
      "publishedAt",
      "contentHtml",
      "searchText",
    ]) {
      expect(set, forbiddenColumn).not.toHaveProperty(forbiddenColumn);
    }
    expect(state.updateCalls[0]?.params).toContain(POST_ID);
    expect(NOW_ISO).toBe("2026-12-22T10:00:00+07:00");
  });

  it("trường tuỳ chọn rỗng lưu null; canonical tương đối giữ dạng đường dẫn sạch", async () => {
    const state = setupMutation();
    const { saveStudioPostSeo } = await load();
    const result = await saveStudioPostSeo(
      actor("editor"),
      makeInput({
        seoTitle: "   ",
        seoDescription: "  ",
        focusKeyword: " ",
        canonicalUrl: " /bai-viet/slug-cu/?fbclid=1 ",
        coverMediaId: "",
        ogMediaId: "",
        secondaryKeywords: [],
        keyTakeaways: [],
        sources: [],
        faq: [],
      }),
    );
    expect(result.ok).toBe(true);
    const set = state.updateCalls[0]?.values ?? {};
    expect(set).toMatchObject({
      seoTitle: null,
      seoDescription: null,
      focusKeyword: null,
      canonicalUrl: "/bai-viet/slug-cu",
      coverMediaId: null,
      ogMediaId: null,
      secondaryKeywords: [],
      keyTakeaways: [],
      sources: [],
      faq: [],
      scheduledFor: null,
    });
  });
});

describe("saveStudioPostSeo — lên lịch xuất bản dự kiến", () => {
  it("lịch sai định dạng / trong quá khứ / quá 730 ngày → invalid_schedule, không transaction", async () => {
    const cases: Array<[string, RegExp]> = [
      ["2026-12-25", /không hợp lệ/i],
      ["2026-02-31T09:00", /không hợp lệ/i],
      ["2026-12-22T10:00", /tương lai/i],
      ["2026-12-22T09:59", /tương lai/i],
      ["2029-12-23T10:00", new RegExp(String(STUDIO_SEO_SCHEDULE_MAX_DAYS))],
    ];
    for (const [scheduledForLocal, pattern] of cases) {
      const state = setupMutation();
      const { saveStudioPostSeo } = await load();
      const result = await saveStudioPostSeo(
        actor("author", "u-ctv"),
        makeInput({ scheduledForLocal }),
      );
      expect(result.ok, scheduledForLocal).toBe(false);
      if (result.ok) continue;
      expect(result.error, scheduledForLocal).toBe("invalid_schedule");
      expect(result.message, scheduledForLocal).toMatch(pattern);
      expect(result.fieldErrors?.scheduledFor, scheduledForLocal).toBeTruthy();
      expect(state.transactionCalled, scheduledForLocal).toBe(0);
    }
  });

  it("bài đã publish: đặt lịch mới bị từ chối dù là editor", async () => {
    const state = setupMutation({
      existingRows: [
        makeExisting({
          status: "published",
          publishedAt: new Date("2026-12-01T00:00:00.000Z"),
        }),
      ],
    });
    const { saveStudioPostSeo } = await load();
    const result = await saveStudioPostSeo(
      actor("editor", "u-editor"),
      makeInput({ scheduledForLocal: "2026-12-25T09:30" }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("invalid_schedule");
      expect(result.message).toContain("đã xuất bản");
      expect(result.fieldErrors?.scheduledFor).toBeTruthy();
    }
    expect(state.transactionCalled).toBe(0);
  });

  it("contributor không có post:publish → schedule_forbidden, không lộ checklist", async () => {
    const state = setupMutation({ existingRows: [makeExisting({ authorId: "u-ctv", status: "draft" })] });
    const { saveStudioPostSeo } = await load();
    const result = await saveStudioPostSeo(
      actor("contributor", "u-ctv"),
      makeInput({ scheduledForLocal: "2026-12-25T09:30" }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("schedule_forbidden");
      expect(result.message).toContain("không đủ quyền lên lịch");
      expect(result).not.toHaveProperty("blocking");
    }
    expect(state.transactionCalled).toBe(0);
  });

  it("author đủ quyền nhưng checklist HARD chưa đạt → not_ready kèm danh sách mục chặn", async () => {
    const state = setupMutation({
      existingRows: [
        makeExisting({
          authorId: "u-author",
          contentJson: NOT_READY_CONTENT,
          title: "Bài ngắn",
          authorBio: "",
        }),
      ],
    });
    const { saveStudioPostSeo } = await load();
    const result = await saveStudioPostSeo(
      actor("author", "u-author"),
      makeInput({ scheduledForLocal: "2026-12-25T09:30" }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("not_ready");
    expect(result.message).toContain("Chưa thể lên lịch xuất bản");
    expect(result.blocking).toEqual(expect.arrayContaining(["lead", "internal-links", "author"]));
    expect(result.blocking).not.toContain("meta");
    expect(state.transactionCalled).toBe(0);
  });

  it("author đủ quyền + checklist đạt → lưu scheduled_for (UTC), kết quả trả giờ Việt Nam", async () => {
    const state = setupMutation({
      existingRows: [makeExisting({ authorId: "u-author", status: "draft" })],
    });
    const { saveStudioPostSeo } = await load();
    const result = await saveStudioPostSeo(
      actor("author", "u-author"),
      makeInput({ scheduledForLocal: "2026-12-25T09:30" }),
    );
    expect(result).toMatchObject({
      ok: true,
      scheduledForLocal: "2026-12-25T09:30",
    });
    if (result.ok) {
      expect(result.normalized.scheduledForLocal).toBe("2026-12-25T09:30");
    }
    const set = state.updateCalls[0]?.values ?? {};
    expect(set.scheduledFor).toBeInstanceOf(Date);
    expect((set.scheduledFor as Date).toISOString()).toBe("2026-12-25T02:30:00.000Z");
    expect(set).not.toHaveProperty("status");
    const audit = state.insertCalls.find((call) => call.table === "audit_logs");
    expect(audit?.values.meta).toMatchObject({ scheduled: true, redirectCreated: false });
    expect(state.revalidateCalls).toEqual([]);
  });

  it("giữ nguyên lịch cũ: contributor sửa SEO vẫn lưu được dù không có post:publish/checklist chưa đạt", async () => {
    const existingSchedule = new Date("2026-12-25T02:30:00.000Z");
    const state = setupMutation({
      existingRows: [
        makeExisting({
          authorId: "u-ctv",
          status: "draft",
          scheduledFor: existingSchedule,
          contentJson: NOT_READY_CONTENT,
        }),
      ],
    });
    const { saveStudioPostSeo } = await load();
    const result = await saveStudioPostSeo(
      actor("contributor", "u-ctv"),
      makeInput({ scheduledForLocal: "2026-12-25T09:30" }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.normalized.scheduledForLocal).toBe("2026-12-25T09:30");
    }
    const set = state.updateCalls[0]?.values ?? {};
    expect((set.scheduledFor as Date).toISOString()).toBe("2026-12-25T02:30:00.000Z");
    const audit = state.insertCalls.find((call) => call.table === "audit_logs");
    expect(audit?.values.meta).toMatchObject({ scheduled: true });
    expect(state.transactionCalled).toBe(1);
  });
});
