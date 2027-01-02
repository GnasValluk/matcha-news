import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getTableName } from "drizzle-orm";
import type { AuthActor } from "@/features/auth/permissions";
import {
  STUDIO_WORKFLOW_NOTE_MAX,
  STUDIO_WORKFLOW_REVISION_NOTE_MAX,
  type StudioWorkflowRequest,
} from "@/features/studio/types";
import {
  STUDIO_AUTO_REVISION_NOTES,
  STUDIO_MANUAL_REVISION_DEFAULT_NOTE,
} from "@/features/studio/workflow-model";

const POST_ID = "22222222-2222-4222-8222-222222222222";
const REVISION_ID = "55555555-5555-4555-8555-555555555555";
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
    slug: "tra-sua-mua-dong-ha-noi",
    title: "Trà sữa mùa đông Hà Nội",
    dek: "Gợi ý quán và topping cho mùa lạnh.",
    excerpt: "Trích đoạn bài viết.",
    contentJson: READY_CONTENT,
    contentHtml: "<p>Nội dung cũ</p>",
    contentText: LEAD_45_WORDS,
    toc: [],
    readingMinutes: 3,
    articleType: "explainer",
    status: "draft",
    authorId: "u-ctv",
    editorId: null,
    coverMediaId: COVER_ID,
    ogMediaId: OG_ID,
    publishedAt: null,
    scheduledFor: null,
    seoTitle: "",
    seoDescription: VALID_DESCRIPTION,
    focusKeyword: "trà sữa mùa đông",
    secondaryKeywords: ["hà nội"],
    canonicalUrl: "",
    noindex: false,
    keyTakeaways: [
      { text: "Chọn quán có nguyên liệu tươi." },
      { text: "Topping ít ngọt dễ uống hơn." },
      { text: "Giữ ấm khi mang đi." },
    ],
    faq: [{ question: "Trà sữa mùa đông uống nóng hay lạnh?", answer: "Uống nóng là phổ biến nhất." }],
    sources: [
      {
        title: "Báo A",
        url: "https://example.com/a",
        publisher: "Báo A",
        accessed_at: "2026-12-20",
      },
      { title: "Tạp chí B", url: "https://example.org/b", accessed_at: "2026-12-21" },
    ],
    updatedAt: new Date("2026-12-20T03:00:00.000Z"),
    categorySlug: "cong-nghe",
    authorName: "Nguyễn An",
    authorBio: "Phóng viên ẩm thực.",
    coverUrl: "https://cdn.example.com/cover.webp",
    coverAlt: "Ảnh bìa trà sữa mùa đông",
    ogUrl: "https://cdn.example.com/og.webp",
    ogAlt: "Ảnh OG trà sữa mùa đông",
    ...overrides,
  };
}

function makeRestorableSnapshot(overrides: Record<string, unknown> = {}) {
  return {
    slug: "slug-cu",
    title: "Tiêu đề khôi phục",
    dek: "Mô tả khôi phục",
    excerpt: "",
    content_json: READY_CONTENT,
    content_html: "<p>Nội dung cũ</p>",
    content_text: "Nội dung cũ",
    toc: [{ id: "muc-cu", text: "Mục cũ", level: 2 }],
    seo_title: "  SEO khôi phục  ",
    seo_description: VALID_DESCRIPTION,
    focus_keyword: "trà sữa",
    secondary_keywords: ["hà nội", "  ", 42],
    canonical_url: "https://matchanews.example/bai-viet/slug-cu",
    noindex: false,
    cover_media_id: COVER_ID,
    og_media_id: OG_ID,
    key_takeaways: [{ text: "Ý cũ" }, { text: 42 }, { text: "  " }],
    faq: [{ question: "Hỏi?", answer: "Đáp." }, { question: "", answer: "" }],
    sources: [
      { title: "Báo cũ", url: "https://example.com/cu", accessed_at: "2026-12-01" },
      { title: "", url: "", publisher: "", accessed_at: "" },
    ],
    ...overrides,
  };
}

function makeRevisionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: REVISION_ID,
    snapshotJson: makeRestorableSnapshot(),
    createdAt: new Date("2026-12-21T03:00:00.000Z"),
    ...overrides,
  };
}

function makeMediaRow(overrides: Record<string, unknown> = {}) {
  return {
    id: COVER_ID,
    url: "https://cdn.example.com/cover.webp",
    altText: "Ảnh bìa trà sữa",
    status: "active",
    ...overrides,
  };
}

function input(overrides: Partial<StudioWorkflowRequest> & { action: StudioWorkflowRequest["action"] }): StudioWorkflowRequest {
  return { postId: POST_ID, ...overrides };
}

/** Gom tham số bind trong SQL của Drizzle để kiểm tra điều kiện WHERE thực tế. */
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

interface SetupOptions {
  existingRows?: unknown[];
  existingError?: unknown;
  revisionRows?: unknown[];
  revisionError?: unknown;
  mediaRows?: unknown[];
  mediaError?: unknown;
  transactionError?: unknown;
  updateReturning?: Array<{ id: string }>;
  revalidateError?: unknown;
  getDbError?: unknown;
  insertReturningIds?: string[];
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

interface InsertRecord {
  table: string;
  values: Record<string, unknown>;
}

function setupMutation(options: SetupOptions = {}) {
  const state = {
    getDbCalls: 0,
    selects: [] as SelectRecord[],
    transactionCalled: 0,
    updateCalls: [] as UpdateRecord[],
    insertCalls: [] as InsertRecord[],
    revalidateCalls: [] as Array<{ postId: string; slug: string }>,
  };
  let returningCounter = 0;
  const returningIds = options.insertReturningIds ?? ["rev-1", "rev-2", "rev-3"];

  const select = (fields: Record<string, unknown>) => {
    const keys = Object.keys(fields);
    const record: SelectRecord = { kind: "unknown", table: "", whereParams: [], limit: 0 };
    state.selects.push(record);
    const chain = {
      from: (table: unknown) => {
        record.table = getTableName(table as never);
        if (keys.includes("categorySlug")) record.kind = "existing";
        else if (keys.includes("snapshotJson")) record.kind = "revision";
        else if (record.table === "media") record.kind = "media";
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
        if (record.kind === "existing") {
          if (options.existingError !== undefined) throw options.existingError;
          return options.existingRows ?? [makeExisting()];
        }
        if (record.kind === "revision") {
          if (options.revisionError !== undefined) throw options.revisionError;
          return options.revisionRows ?? [makeRevisionRow()];
        }
        if (record.kind === "media") {
          if (options.mediaError !== undefined) throw options.mediaError;
          return options.mediaRows ?? [makeMediaRow()];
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
                };
              },
            };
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
              returning: async () => {
                const next = returningIds[returningCounter] ?? `rev-${returningCounter + 1}`;
                returningCounter += 1;
                return [{ id: next }];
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
    revalidateAfterPostChange: (value: { postId: string; slug: string }) => {
      state.revalidateCalls.push(value);
      if (options.revalidateError !== undefined) throw options.revalidateError;
    },
  }));

  return state;
}

async function load() {
  return import("@/features/studio/workflow-mutations");
}

function insertsOf(state: ReturnType<typeof setupMutation>, table: string) {
  return state.insertCalls.filter((call) => call.table === table);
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

describe("executeStudioWorkflow — validate sớm & tra bài (P3-07)", () => {
  it("postId sai hoặc ghi chú vượt 2000 ký tự → invalid_input, không chạm DB", async () => {
    const state = setupMutation();
    const { executeStudioWorkflow } = await load();

    expect(await executeStudioWorkflow(actor("editor"), input({ action: "submit_review", postId: "post-1" }))).toEqual({
      ok: false,
      error: "invalid_input",
    });

    const tooLong = await executeStudioWorkflow(
      actor("editor"),
      input({ action: "submit_review", note: "x".repeat(STUDIO_WORKFLOW_NOTE_MAX + 1) }),
    );
    expect(tooLong.ok).toBe(false);
    if (tooLong.ok) return;
    expect(tooLong.error).toBe("invalid_input");
    expect(tooLong.message).toContain(String(STUDIO_WORKFLOW_NOTE_MAX));
    expect(tooLong.fieldErrors?.note).toBeTruthy();

    expect(state.getDbCalls).toBe(0);
    expect(state.selects).toEqual([]);
    expect(state.transactionCalled).toBe(0);
  });

  it("không tìm thấy bài hoặc status DB lạ → not_found, không transaction", async () => {
    for (const existingRows of [[], [makeExisting({ status: "bogus" })]]) {
      const state = setupMutation({ existingRows });
      const { executeStudioWorkflow } = await load();
      expect(await executeStudioWorkflow(actor("editor"), input({ action: "submit_review" }))).toEqual({
        ok: false,
        error: "not_found",
      });
      expect(state.selects).toHaveLength(1);
      expect(state.selects[0]).toMatchObject({ kind: "existing", table: "posts", limit: 1 });
      expect(state.selects[0]?.whereParams).toContain(POST_ID);
      expect(state.transactionCalled).toBe(0);
    }
  });
});

describe("executeStudioWorkflow — gửi duyệt & yêu cầu chỉnh sửa (P3-07)", () => {
  it("contributor gửi duyệt bài của mình: snapshot tự động + audit + redirect về danh sách bài", async () => {
    const state = setupMutation({
      existingRows: [makeExisting({ status: "draft", scheduledFor: new Date("2026-12-20T02:00:00.000Z") })],
    });
    const { executeStudioWorkflow } = await load();
    const result = await executeStudioWorkflow(
      actor("contributor", "u-ctv"),
      input({ action: "submit_review", note: "  Nhờ biên tập xem giúp  " }),
    );
    expect(result).toEqual({
      ok: true,
      action: "submit_review",
      status: "in_review",
      statusLabel: "Chờ duyệt",
      revisionId: "rev-1",
      redirectTo: "/studio/bai-viet?cap-nhat=submit_review",
    });
    expect(state.transactionCalled).toBe(1);

    const revisions = insertsOf(state, "post_revisions");
    expect(revisions).toHaveLength(1);
    expect(revisions[0]?.values).toMatchObject({
      postId: POST_ID,
      editorId: "u-ctv",
      changeNote: STUDIO_AUTO_REVISION_NOTES.submit_review,
      createdAt: NOW,
    });
    expect((revisions[0]?.values.snapshotJson as { title: string }).title).toBe("Trà sữa mùa đông Hà Nội");

    expect(state.updateCalls).toHaveLength(1);
    expect(state.updateCalls[0]?.table).toBe("posts");
    expect(state.updateCalls[0]?.values).toEqual({
      status: "in_review",
      updatedAt: NOW,
      scheduledFor: null,
    });
    expect(state.updateCalls[0]?.params).toEqual(expect.arrayContaining([POST_ID, "draft"]));

    const audits = insertsOf(state, "audit_logs");
    expect(audits).toHaveLength(1);
    expect(audits[0]?.values).toMatchObject({
      actorId: "u-ctv",
      action: "post.submit_review",
      entityType: "post",
      entityId: POST_ID,
      meta: { from: "draft", to: "in_review", note: "Nhờ biên tập xem giúp", revisionId: "rev-1" },
    });
    expect(state.revalidateCalls).toEqual([]);
  });

  it("bài Cần chỉnh sửa gửi duyệt lại được; editor gửi duyệt ghi editorId, không redirect", async () => {
    const state = setupMutation({ existingRows: [makeExisting({ status: "changes_requested" })] });
    const { executeStudioWorkflow } = await load();
    const result = await executeStudioWorkflow(actor("editor", "u-ed"), input({ action: "submit_review" }));
    expect(result).toMatchObject({ ok: true, action: "submit_review", status: "in_review" });
    if (result.ok) expect(result).not.toHaveProperty("redirectTo");
    expect(state.updateCalls[0]?.values).toEqual({
      status: "in_review",
      updatedAt: NOW,
      editorId: "u-ed",
      scheduledFor: null,
    });
    const audit = insertsOf(state, "audit_logs")[0];
    expect(audit?.values.meta).toEqual({ from: "changes_requested", to: "in_review", revisionId: "rev-1" });
  });

  it("contributor không gửi duyệt được bài người khác hoặc bài đang chờ duyệt", async () => {
    const otherState = setupMutation({ existingRows: [makeExisting({ authorId: "u-khac", status: "draft" })] });
    const { executeStudioWorkflow } = await load();
    expect(
      await executeStudioWorkflow(actor("contributor", "u-ctv"), input({ action: "submit_review" })),
    ).toEqual({ ok: false, error: "forbidden" });
    expect(otherState.transactionCalled).toBe(0);

    const inReviewState = setupMutation({ existingRows: [makeExisting({ status: "in_review" })] });
    const { executeStudioWorkflow: execute2 } = await load();
    const inReview = await execute2(actor("contributor", "u-ctv"), input({ action: "submit_review" }));
    expect(inReview.ok).toBe(false);
    if (!inReview.ok) {
      expect(inReview.error).toBe("invalid_transition");
      expect(inReview.message).toContain("Chờ duyệt");
    }
    expect(inReviewState.transactionCalled).toBe(0);
  });

  it("editor yêu cầu chỉnh sửa bắt buộc có phản hồi; thiếu phản hồi → invalid_input, không transaction", async () => {
    for (const note of [undefined, "", "   "]) {
      const state = setupMutation({ existingRows: [makeExisting({ status: "in_review" })] });
      const { executeStudioWorkflow } = await load();
      const result = await executeStudioWorkflow(
        actor("editor", "u-ed"),
        input({ action: "request_changes", ...(note === undefined ? {} : { note }) }),
      );
      expect(result.ok, JSON.stringify(note)).toBe(false);
      if (result.ok) continue;
      expect(result.error).toBe("invalid_input");
      expect(result.message).toContain("phản hồi biên tập");
      expect(result.fieldErrors?.note).toBeTruthy();
      expect(state.transactionCalled).toBe(0);
    }
  });

  it("editor yêu cầu chỉnh sửa: lưu snapshot + audit kèm phản hồi, xoá lịch cũ", async () => {
    const state = setupMutation({
      existingRows: [
        makeExisting({ status: "in_review", scheduledFor: new Date("2026-12-25T02:30:00.000Z") }),
      ],
    });
    const { executeStudioWorkflow } = await load();
    const result = await executeStudioWorkflow(
      actor("editor", "u-ed"),
      input({ action: "request_changes", note: "  Mở bài cần thêm số liệu và nguồn.  " }),
    );
    expect(result).toMatchObject({
      ok: true,
      action: "request_changes",
      status: "changes_requested",
      statusLabel: "Cần chỉnh sửa",
      revisionId: "rev-1",
    });
    if (result.ok) expect(result).not.toHaveProperty("redirectTo");
    const revisions = insertsOf(state, "post_revisions");
    expect(revisions[0]?.values.changeNote).toBe(STUDIO_AUTO_REVISION_NOTES.request_changes);
    expect(state.updateCalls[0]?.values).toEqual({
      status: "changes_requested",
      updatedAt: NOW,
      editorId: "u-ed",
      scheduledFor: null,
    });
    const audit = insertsOf(state, "audit_logs")[0];
    expect(audit?.values).toMatchObject({
      actorId: "u-ed",
      action: "post.request_changes",
      meta: {
        from: "in_review",
        to: "changes_requested",
        note: "Mở bài cần thêm số liệu và nguồn.",
        revisionId: "rev-1",
      },
    });
    expect(state.revalidateCalls).toEqual([]);
  });

  it("author/contributor không được yêu cầu chỉnh sửa (chỉ editor+)", async () => {
    for (const who of [actor("author", "u-ctv"), actor("contributor", "u-ctv")]) {
      const state = setupMutation({ existingRows: [makeExisting({ status: "in_review" })] });
      const { executeStudioWorkflow } = await load();
      const result = await executeStudioWorkflow(who, input({ action: "request_changes", note: "Sửa đi." }));
      expect(result, who.role).toEqual({ ok: false, error: "forbidden" });
      expect(state.transactionCalled, who.role).toBe(0);
    }
  });
});

describe("executeStudioWorkflow — xuất bản, lên lịch, gỡ xuất bản, lưu trữ (P3-07)", () => {
  it("contributor không publish/schedule được dù đủ điều kiện; state sai bị chặn trước quyền", async () => {
    const draftPublish = setupMutation({ existingRows: [makeExisting({ status: "draft" })] });
    const { executeStudioWorkflow } = await load();
    const first = await executeStudioWorkflow(actor("contributor"), input({ action: "publish" }));
    expect(first.ok).toBe(false);
    if (!first.ok) expect(first.error).toBe("invalid_transition");
    expect(draftPublish.transactionCalled).toBe(0);

    for (const action of ["publish", "schedule"] as const) {
      const state = setupMutation({ existingRows: [makeExisting({ status: "in_review" })] });
      const { executeStudioWorkflow: execute2 } = await load();
      const result = await execute2(
        actor("contributor"),
        input({ action, ...(action === "schedule" ? { scheduledForLocal: "2026-12-25T09:30" } : {}) }),
      );
      expect(result, action).toEqual({ ok: false, error: "forbidden" });
      expect(state.transactionCalled, action).toBe(0);
    }

    const authorOther = setupMutation({
      existingRows: [makeExisting({ status: "in_review", authorId: "u-khac" })],
    });
    const { executeStudioWorkflow: execute3 } = await load();
    expect(
      await execute3(actor("author", "u-author"), input({ action: "publish" })),
    ).toEqual({ ok: false, error: "forbidden" });
    expect(authorOther.transactionCalled).toBe(0);
  });

  it("author xuất bản bài của mình: publishedAt = thời điểm thao tác, xoá lịch, snapshot + audit + revalidate", async () => {
    const state = setupMutation({
      existingRows: [
        makeExisting({
          status: "in_review",
          authorId: "u-author",
          scheduledFor: new Date("2026-12-30T02:30:00.000Z"),
          contentUpdatedAt: new Date("2026-12-21T03:00:00.000Z"),
        }),
      ],
    });
    const { executeStudioWorkflow } = await load();
    const result = await executeStudioWorkflow(actor("author", "u-author"), input({ action: "publish" }));
    expect(result).toEqual({
      ok: true,
      action: "publish",
      status: "published",
      statusLabel: "Đã xuất bản",
      publishedAtIso: NOW_ISO,
      revisionId: "rev-1",
      redirectTo: "/studio/bai-viet?cap-nhat=publish",
    });
    const set = state.updateCalls[0]?.values ?? {};
    expect(set).toEqual({
      status: "published",
      updatedAt: NOW,
      publishedAt: NOW,
      scheduledFor: null,
    });
    expect(set).not.toHaveProperty("contentUpdatedAt");
    expect(set).not.toHaveProperty("editorId");
    expect(state.updateCalls[0]?.params).toEqual(expect.arrayContaining([POST_ID, "in_review"]));

    const revisions = insertsOf(state, "post_revisions");
    expect(revisions).toHaveLength(1);
    expect(revisions[0]?.values.changeNote).toBe(STUDIO_AUTO_REVISION_NOTES.publish);
    const audit = insertsOf(state, "audit_logs")[0];
    expect(audit?.values).toMatchObject({
      actorId: "u-author",
      action: "post.publish",
      entityId: POST_ID,
      meta: { from: "in_review", to: "published", revisionId: "rev-1" },
    });
    expect(state.revalidateCalls).toEqual([{ postId: POST_ID, slug: "tra-sua-mua-dong-ha-noi" }]);
  });

  it("editor xuất bản bài đã lên lịch: ghi editorId, không redirect; checklist chưa đạt → not_ready kèm mục chặn", async () => {
    const state = setupMutation({
      existingRows: [makeExisting({ status: "scheduled", authorId: "u-ctv" })],
    });
    const { executeStudioWorkflow } = await load();
    const result = await executeStudioWorkflow(actor("editor", "u-ed"), input({ action: "publish" }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.status).toBe("published");
      expect(result).not.toHaveProperty("redirectTo");
    }
    expect(state.updateCalls[0]?.values).toMatchObject({
      status: "published",
      editorId: "u-ed",
      publishedAt: NOW,
      scheduledFor: null,
    });

    const notReadyState = setupMutation({
      existingRows: [
        makeExisting({
          status: "in_review",
          authorId: "u-author",
          title: "Bài ngắn",
          contentJson: NOT_READY_CONTENT,
          authorBio: "",
        }),
      ],
    });
    const { executeStudioWorkflow: execute2 } = await load();
    const notReady = await execute2(actor("author", "u-author"), input({ action: "publish" }));
    expect(notReady.ok).toBe(false);
    if (notReady.ok) return;
    expect(notReady.error).toBe("not_ready");
    expect(notReady.message).toContain("Chưa thể xuất bản");
    expect(notReady.message).toContain("mục bắt buộc");
    const blocking = notReady.blocking ?? [];
    expect(blocking.some((label) => label.includes("Đoạn mở đầu"))).toBe(true);
    expect(blocking.some((label) => label.includes("internal link"))).toBe(true);
    expect(blocking.some((label) => label.includes("Tác giả"))).toBe(true);
    expect(blocking.some((label) => label.includes("description"))).toBe(false);
    expect(blocking.length).toBeGreaterThan(0);
    expect(notReadyState.transactionCalled).toBe(0);
  });

  it("lên lịch hợp lệ: lưu scheduled_for (UTC), trả giờ Việt Nam, audit kèm thời gian; không snapshot/revalidate", async () => {
    const state = setupMutation({
      existingRows: [makeExisting({ status: "in_review", authorId: "u-author" })],
    });
    const { executeStudioWorkflow } = await load();
    const result = await executeStudioWorkflow(
      actor("author", "u-author"),
      input({ action: "schedule", scheduledForLocal: "2026-12-25T09:30" }),
    );
    expect(result).toEqual({
      ok: true,
      action: "schedule",
      status: "scheduled",
      statusLabel: "Đã lên lịch",
      scheduledForLocal: "2026-12-25T09:30",
      redirectTo: "/studio/bai-viet?cap-nhat=schedule",
    });
    const set = state.updateCalls[0]?.values ?? {};
    expect(set.status).toBe("scheduled");
    expect((set.updatedAt as Date).toISOString()).toBe(NOW.toISOString());
    expect(set.scheduledFor).toBeInstanceOf(Date);
    expect((set.scheduledFor as Date).toISOString()).toBe("2026-12-25T02:30:00.000Z");
    expect(set).not.toHaveProperty("editorId");
    expect(insertsOf(state, "post_revisions")).toEqual([]);
    const audit = insertsOf(state, "audit_logs")[0];
    expect(audit?.values).toMatchObject({
      actorId: "u-author",
      action: "post.schedule",
      meta: { from: "in_review", to: "scheduled", scheduledFor: "2026-12-25T09:30:00+07:00" },
    });
    expect(state.revalidateCalls).toEqual([]);

    const editorState = setupMutation({
      existingRows: [makeExisting({ status: "in_review", authorId: "u-ctv" })],
    });
    const { executeStudioWorkflow: execute2 } = await load();
    const editorResult = await execute2(
      actor("editor", "u-ed"),
      input({ action: "schedule", scheduledForLocal: "2026-12-25T09:30" }),
    );
    expect(editorResult.ok).toBe(true);
    if (editorResult.ok) expect(editorResult).not.toHaveProperty("redirectTo");
    expect(editorState.updateCalls[0]?.values).toMatchObject({ editorId: "u-ed" });
  });

  it("lên lịch sai định dạng/quá khứ → invalid_schedule kèm fieldErrors; checklist chưa đạt → not_ready", async () => {
    for (const scheduledForLocal of ["", "2026-12-22T09:00", "2026-12-22T10:00", "22/12/2026 10:00", "2028-12-22T10:00"]) {
      const state = setupMutation({ existingRows: [makeExisting({ status: "draft", authorId: "u-author" })] });
      const { executeStudioWorkflow } = await load();
      const result = await executeStudioWorkflow(
        actor("author", "u-author"),
        input({ action: "schedule", scheduledForLocal }),
      );
      expect(result.ok, scheduledForLocal).toBe(false);
      if (result.ok) continue;
      expect(result.error, scheduledForLocal).toBe("invalid_schedule");
      expect(result.fieldErrors?.scheduledForLocal, scheduledForLocal).toBeTruthy();
      expect(state.transactionCalled, scheduledForLocal).toBe(0);
    }

    const notReadyState = setupMutation({
      existingRows: [
        makeExisting({
          status: "draft",
          authorId: "u-author",
          title: "Bài ngắn",
          contentJson: NOT_READY_CONTENT,
        }),
      ],
    });
    const { executeStudioWorkflow: execute2 } = await load();
    const notReady = await execute2(
      actor("author", "u-author"),
      input({ action: "schedule", scheduledForLocal: "2026-12-25T09:30" }),
    );
    expect(notReady.ok).toBe(false);
    if (notReady.ok) return;
    expect(notReady.error).toBe("not_ready");
    expect(notReady.message).toContain("Chưa thể lên lịch xuất bản");
    expect(notReady.blocking?.length).toBeGreaterThan(0);
    expect(notReadyState.transactionCalled).toBe(0);
    expect(notReadyState.selects.some((item) => item.kind === "revision")).toBe(false);
  });

  it("gỡ xuất bản: author/contributor bị chặn; editor gỡ được, xoá publishedAt, revalidate ngay", async () => {
    const publishedAt = new Date("2026-12-01T02:00:00.000Z");
    for (const who of [actor("author", "u-author"), actor("contributor", "u-author")]) {
      const state = setupMutation({
        existingRows: [makeExisting({ status: "published", authorId: "u-author", publishedAt })],
      });
      const { executeStudioWorkflow } = await load();
      expect(
        await executeStudioWorkflow(who, input({ action: "unpublish" })),
        who.role,
      ).toEqual({ ok: false, error: "forbidden" });
      expect(state.transactionCalled, who.role).toBe(0);
    }

    const state = setupMutation({
      existingRows: [makeExisting({ status: "published", authorId: "u-author", publishedAt })],
    });
    const { executeStudioWorkflow } = await load();
    const result = await executeStudioWorkflow(actor("editor", "u-ed"), input({ action: "unpublish" }));
    expect(result).toEqual({
      ok: true,
      action: "unpublish",
      status: "draft",
      statusLabel: "Bản nháp",
    });
    expect(state.updateCalls[0]?.values).toEqual({
      status: "draft",
      updatedAt: NOW,
      editorId: "u-ed",
      publishedAt: null,
      scheduledFor: null,
    });
    expect(insertsOf(state, "post_revisions")).toEqual([]);
    const audit = insertsOf(state, "audit_logs")[0];
    expect(audit?.values).toMatchObject({
      actorId: "u-ed",
      action: "post.unpublish",
      meta: { from: "published", to: "draft" },
    });
    expect(state.revalidateCalls).toEqual([{ postId: POST_ID, slug: "tra-sua-mua-dong-ha-noi" }]);
  });

  it("lưu trữ chỉ editor+: lưu snapshot, xoá lịch, revalidate nếu đang/đã published; archived không đi đâu", async () => {
    const authorState = setupMutation({ existingRows: [makeExisting({ status: "in_review", authorId: "u-author" })] });
    const { executeStudioWorkflow } = await load();
    expect(
      await executeStudioWorkflow(actor("author", "u-author"), input({ action: "archive" })),
    ).toEqual({ ok: false, error: "forbidden" });
    expect(authorState.transactionCalled).toBe(0);

    const draftState = setupMutation({
      existingRows: [
        makeExisting({ status: "scheduled", authorId: "u-ctv", scheduledFor: new Date("2026-12-25T02:30:00.000Z") }),
      ],
    });
    const { executeStudioWorkflow: execute2 } = await load();
    const archivedDraft = await execute2(actor("editor", "u-ed"), input({ action: "archive" }));
    expect(archivedDraft).toEqual({
      ok: true,
      action: "archive",
      status: "archived",
      statusLabel: "Lưu trữ",
      revisionId: "rev-1",
      redirectTo: "/studio/bai-viet?cap-nhat=archive",
    });
    expect(draftState.updateCalls[0]?.values).toEqual({
      status: "archived",
      updatedAt: NOW,
      editorId: "u-ed",
      scheduledFor: null,
    });
    expect(insertsOf(draftState, "post_revisions")[0]?.values.changeNote).toBe(
      STUDIO_AUTO_REVISION_NOTES.archive,
    );
    const audit = insertsOf(draftState, "audit_logs")[0];
    expect(audit?.values).toMatchObject({
      actorId: "u-ed",
      action: "post.archive",
      meta: { from: "scheduled", to: "archived", revisionId: "rev-1" },
    });
    expect(draftState.revalidateCalls).toEqual([]);

    const publishedState = setupMutation({
      existingRows: [makeExisting({ status: "published", publishedAt: new Date("2026-12-01T02:00:00.000Z") })],
    });
    const { executeStudioWorkflow: execute3 } = await load();
    const archivedPublished = await execute3(actor("admin", "u-admin"), input({ action: "archive" }));
    expect(archivedPublished.ok).toBe(true);
    expect(publishedState.revalidateCalls).toEqual([{ postId: POST_ID, slug: "tra-sua-mua-dong-ha-noi" }]);

    const archivedState = setupMutation({ existingRows: [makeExisting({ status: "archived" })] });
    const { executeStudioWorkflow: execute4 } = await load();
    const blocked = await execute4(actor("admin", "u-admin"), input({ action: "archive" }));
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.error).toBe("invalid_transition");
    expect(archivedState.transactionCalled).toBe(0);
  });

  it("bài bị đổi trạng thái ở nơi khác (update 0 dòng) → invalid_transition thân thiện, không ghi audit", async () => {
    const state = setupMutation({
      existingRows: [makeExisting({ status: "in_review" })],
      updateReturning: [],
    });
    const { executeStudioWorkflow } = await load();
    const result = await executeStudioWorkflow(actor("editor", "u-ed"), input({ action: "publish" }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("invalid_transition");
    expect(result.message).toContain("Trạng thái bài đã thay đổi ở nơi khác");
    expect(insertsOf(state, "audit_logs")).toEqual([]);
    expect(state.transactionCalled).toBe(1);
  });
});

describe("executeStudioWorkflow — lưu & khôi phục phiên bản (P3-07)", () => {
  it("lưu phiên bản: ghi chú tuỳ chọn/mặc định, snapshot hiện tại, audit post.save_revision", async () => {
    const state = setupMutation({ existingRows: [makeExisting({ status: "draft", authorId: "u-ctv" })] });
    const { executeStudioWorkflow } = await load();
    const result = await executeStudioWorkflow(
      actor("contributor", "u-ctv"),
      input({ action: "save_revision", note: "  Bản trước khi sửa mở bài  " }),
    );
    expect(result).toEqual({
      ok: true,
      action: "save_revision",
      status: "draft",
      statusLabel: "Bản nháp",
      revisionId: "rev-1",
    });
    if (result.ok) expect(result).not.toHaveProperty("redirectTo");
    const revisions = insertsOf(state, "post_revisions");
    expect(revisions).toHaveLength(1);
    expect(revisions[0]?.values).toMatchObject({
      postId: POST_ID,
      editorId: "u-ctv",
      changeNote: "Bản trước khi sửa mở bài",
      createdAt: NOW,
    });
    const snapshot = revisions[0]?.values.snapshotJson as Record<string, unknown>;
    expect(snapshot).toMatchObject({
      slug: "tra-sua-mua-dong-ha-noi",
      title: "Trà sữa mùa đông Hà Nội",
      dek: "Gợi ý quán và topping cho mùa lạnh.",
      seo_description: VALID_DESCRIPTION,
      focus_keyword: "trà sữa mùa đông",
      cover_media_id: COVER_ID,
      og_media_id: OG_ID,
      noindex: false,
      key_takeaways: [{ text: "Chọn quán có nguyên liệu tươi." }, { text: "Topping ít ngọt dễ uống hơn." }, { text: "Giữ ấm khi mang đi." }],
      faq: [{ question: "Trà sữa mùa đông uống nóng hay lạnh?", answer: "Uống nóng là phổ biến nhất." }],
      sources: [
        { title: "Báo A", url: "https://example.com/a", publisher: "Báo A", accessed_at: "2026-12-20" },
        { title: "Tạp chí B", url: "https://example.org/b", accessed_at: "2026-12-21" },
      ],
    });
    const audit = insertsOf(state, "audit_logs")[0];
    expect(audit?.values).toMatchObject({
      actorId: "u-ctv",
      action: "post.save_revision",
      entityType: "post",
      entityId: POST_ID,
      meta: { status: "draft", changeNote: "Bản trước khi sửa mở bài", revisionId: "rev-1" },
    });
    expect(state.updateCalls).toEqual([]);
    expect(state.revalidateCalls).toEqual([]);

    // Không nhập ghi chú → dùng ghi chú mặc định.
    const defaultState = setupMutation({ existingRows: [makeExisting({ status: "draft" })] });
    const { executeStudioWorkflow: execute2 } = await load();
    const defaultResult = await execute2(actor("editor", "u-ed"), input({ action: "save_revision" }));
    expect(defaultResult.ok).toBe(true);
    expect(insertsOf(defaultState, "post_revisions")[0]?.values.changeNote).toBe(
      STUDIO_MANUAL_REVISION_DEFAULT_NOTE,
    );
  });

  it("lưu phiên bản: contributor chỉ bài mình ở draft/changes_requested; editor không lưu bài archived; ghi chú > 300 ký tự bị chặn", async () => {
    const forbiddenCases: Array<{ who: AuthActor; existing: Record<string, unknown>; label: string }> = [
      { who: actor("contributor", "u-khac"), existing: { authorId: "u-ctv", status: "draft" }, label: "người khác" },
      { who: actor("contributor", "u-ctv"), existing: { authorId: "u-ctv", status: "in_review" }, label: "in_review" },
      { who: actor("contributor", "u-ctv"), existing: { authorId: "u-ctv", status: "published" }, label: "published" },
      { who: actor("editor", "u-ed"), existing: { authorId: "u-ctv", status: "archived" }, label: "archived" },
      { who: actor("reader", "u-reader"), existing: { authorId: "u-reader", status: "draft" }, label: "reader" },
    ];
    for (const testCase of forbiddenCases) {
      const state = setupMutation({ existingRows: [makeExisting(testCase.existing)] });
      const { executeStudioWorkflow } = await load();
      expect(
        await executeStudioWorkflow(testCase.who, input({ action: "save_revision" })),
        testCase.label,
      ).toEqual({ ok: false, error: "forbidden" });
      expect(state.transactionCalled, testCase.label).toBe(0);
    }

    const longState = setupMutation({ existingRows: [makeExisting({ status: "draft" })] });
    const { executeStudioWorkflow } = await load();
    const long = await executeStudioWorkflow(
      actor("contributor", "u-ctv"),
      input({ action: "save_revision", note: "x".repeat(STUDIO_WORKFLOW_REVISION_NOTE_MAX + 1) }),
    );
    expect(long.ok).toBe(false);
    if (!long.ok) {
      expect(long.error).toBe("invalid_input");
      expect(long.message).toContain(String(STUDIO_WORKFLOW_REVISION_NOTE_MAX));
      expect(long.fieldErrors?.note).toBeTruthy();
    }
    expect(longState.transactionCalled).toBe(0);
  });

  it("khôi phục phiên bản: kiểm media active, lưu bản trước + bản khôi phục mới, không đổi slug/status, audit + revalidate nếu published", async () => {
    const state = setupMutation({
      existingRows: [
        makeExisting({
          status: "published",
          editorId: "u-ed",
          publishedAt: new Date("2026-12-01T02:00:00.000Z"),
        }),
      ],
      mediaRows: [makeMediaRow({ id: COVER_ID })],
    });
    const { executeStudioWorkflow } = await load();
    const result = await executeStudioWorkflow(
      actor("editor", "u-ed"),
      input({ action: "restore_revision", revisionId: `  ${REVISION_ID}  ` }),
    );
    expect(result).toEqual({
      ok: true,
      action: "restore_revision",
      status: "published",
      statusLabel: "Đã xuất bản",
      revisionId: "rev-1",
    });

    const selects = state.selects.map((item) => item.kind);
    expect(selects).toEqual(["existing", "revision", "media"]);
    const revisionSelect = state.selects.find((item) => item.kind === "revision");
    expect(revisionSelect?.whereParams).toEqual(expect.arrayContaining([REVISION_ID, POST_ID]));
    expect(revisionSelect?.limit).toBe(1);
    const mediaSelect = state.selects.find((item) => item.kind === "media");
    expect(mediaSelect?.limit).toBe(2);
    expect(mediaSelect?.whereParams).toEqual(
      expect.arrayContaining([COVER_ID, OG_ID, "active"]),
    );

    const set = state.updateCalls[0]?.values ?? {};
    expect(set).toMatchObject({
      title: "Tiêu đề khôi phục",
      dek: "Mô tả khôi phục",
      contentJson: READY_CONTENT,
      seoTitle: "SEO khôi phục",
      seoDescription: VALID_DESCRIPTION,
      focusKeyword: "trà sữa",
      secondaryKeywords: ["hà nội"],
      canonicalUrl: "https://matchanews.example/bai-viet/slug-cu",
      noindex: false,
      coverMediaId: COVER_ID,
      ogMediaId: null,
      keyTakeaways: [{ text: "Ý cũ" }],
      faq: [{ question: "Hỏi?", answer: "Đáp." }],
      sources: [{ title: "Báo cũ", url: "https://example.com/cu", accessed_at: "2026-12-01" }],
      contentUpdatedAt: NOW,
      updatedAt: NOW,
      editorId: "u-ed",
    });
    expect(String(set.contentHtml)).toContain("Mục chính");
    expect(typeof set.contentText).toBe("string");
    expect(String(set.contentText)).toContain("Trà sữa mùa đông");
    expect(typeof set.searchText).toBe("string");
    expect(typeof set.readingMinutes).toBe("number");
    expect(Array.isArray(set.toc)).toBe(true);
    expect((set.toc as unknown[]).length).toBeGreaterThan(0);
    expect(set.contentVersion).toBeDefined();
    expect(set).not.toHaveProperty("slug");
    expect(set).not.toHaveProperty("status");
    expect(set).not.toHaveProperty("publishedAt");
    expect(state.updateCalls[0]?.params).toEqual(
      expect.arrayContaining([POST_ID, "published"]),
    );

    const revisions = insertsOf(state, "post_revisions");
    expect(revisions).toHaveLength(2);
    expect(revisions[0]?.values).toMatchObject({
      postId: POST_ID,
      editorId: "u-ed",
      changeNote: STUDIO_AUTO_REVISION_NOTES.restore_before,
      createdAt: NOW,
    });
    expect((revisions[0]?.values.snapshotJson as { title: string; slug: string }).title).toBe(
      "Trà sữa mùa đông Hà Nội",
    );
    expect((revisions[0]?.values.snapshotJson as { slug: string }).slug).toBe(
      "tra-sua-mua-dong-ha-noi",
    );
    expect(revisions[1]?.values).toMatchObject({
      postId: POST_ID,
      editorId: "u-ed",
      changeNote: STUDIO_AUTO_REVISION_NOTES.restore_after,
      createdAt: NOW,
    });
    expect(revisions[1]?.values.snapshotJson).toMatchObject({
      slug: "tra-sua-mua-dong-ha-noi",
      title: "Tiêu đề khôi phục",
      cover_media_id: COVER_ID,
      og_media_id: null,
      content_json: READY_CONTENT,
    });

    const audit = insertsOf(state, "audit_logs")[0];
    expect(audit?.values).toMatchObject({
      actorId: "u-ed",
      action: "post.restore_revision",
      entityType: "post",
      entityId: POST_ID,
      meta: { fromStatus: "published", restoredRevisionId: REVISION_ID, newRevisionId: "rev-1" },
    });
    expect(state.revalidateCalls).toEqual([{ postId: POST_ID, slug: "tra-sua-mua-dong-ha-noi" }]);
  });

  it("contributor khôi phục bài của mình ở draft được (không ghi editorId, không revalidate)", async () => {
    const state = setupMutation({
      existingRows: [makeExisting({ status: "draft", authorId: "u-ctv" })],
    });
    const { executeStudioWorkflow } = await load();
    const result = await executeStudioWorkflow(
      actor("contributor", "u-ctv"),
      input({ action: "restore_revision", revisionId: REVISION_ID }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.status).toBe("draft");
    const set = state.updateCalls[0]?.values ?? {};
    expect(set).not.toHaveProperty("editorId");
    expect(state.revalidateCalls).toEqual([]);
  });

  it("khôi phục: không đủ quyền/thiếu revisionId/không tìm thấy phiên bản/nội dung rác đều dừng trước transaction", async () => {
    const forbidden = setupMutation({
      existingRows: [makeExisting({ status: "in_review", authorId: "u-ctv" })],
    });
    const { executeStudioWorkflow } = await load();
    expect(
      await executeStudioWorkflow(
        actor("contributor", "u-ctv"),
        input({ action: "restore_revision", revisionId: REVISION_ID }),
      ),
    ).toEqual({ ok: false, error: "forbidden" });
    expect(forbidden.transactionCalled).toBe(0);

    const missingIdState = setupMutation({ existingRows: [makeExisting({ status: "draft" })] });
    const { executeStudioWorkflow: execute2 } = await load();
    const missingId = await execute2(
      actor("editor", "u-ed"),
      input({ action: "restore_revision", revisionId: "   " }),
    );
    expect(missingId.ok).toBe(false);
    if (!missingId.ok) {
      expect(missingId.error).toBe("invalid_input");
      expect(missingId.fieldErrors?.revisionId).toBeTruthy();
    }
    expect(missingIdState.transactionCalled).toBe(0);

    const notFoundState = setupMutation({
      existingRows: [makeExisting({ status: "draft" })],
      revisionRows: [],
    });
    const { executeStudioWorkflow: execute3 } = await load();
    expect(
      await execute3(actor("editor", "u-ed"), input({ action: "restore_revision", revisionId: REVISION_ID })),
    ).toEqual({ ok: false, error: "revision_not_found" });
    expect(notFoundState.transactionCalled).toBe(0);

    const invalidState = setupMutation({
      existingRows: [makeExisting({ status: "draft" })],
      revisionRows: [makeRevisionRow({ snapshotJson: { title: "Rác" } })],
    });
    const { executeStudioWorkflow: execute4 } = await load();
    expect(
      await execute4(actor("editor", "u-ed"), input({ action: "restore_revision", revisionId: REVISION_ID })),
    ).toEqual({ ok: false, error: "invalid_content" });
    expect(invalidState.transactionCalled).toBe(0);
  });

  it("khôi phục mà bài đổi trạng thái giữa chừng (update 0 dòng) → invalid_transition", async () => {
    const state = setupMutation({
      existingRows: [makeExisting({ status: "draft" })],
      updateReturning: [],
    });
    const { executeStudioWorkflow } = await load();
    const result = await executeStudioWorkflow(
      actor("editor", "u-ed"),
      input({ action: "restore_revision", revisionId: REVISION_ID }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("invalid_transition");
      expect(result.message).toContain("Trạng thái bài đã thay đổi ở nơi khác");
    }
    expect(insertsOf(state, "audit_logs")).toEqual([]);
  });
});

describe("executeStudioWorkflow — lỗi DB & revalidate an toàn (P3-07)", () => {
  it("lỗi đọc/ghi DB → db_error, chỉ log tên lỗi, không lộ DSN/secret", async () => {
    const secret = new Error("postgres://user:secret@example.invalid/db");
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const scenarios: Array<{ label: string; options: SetupOptions; input: StudioWorkflowRequest }> = [
      { label: "getDb", options: { getDbError: secret }, input: input({ action: "submit_review" }) },
      { label: "existing", options: { existingError: secret }, input: input({ action: "submit_review" }) },
      { label: "transaction", options: { transactionError: secret }, input: input({ action: "submit_review" }) },
      {
        label: "revision",
        options: { revisionError: secret },
        input: input({ action: "restore_revision", revisionId: REVISION_ID }),
      },
      {
        label: "media",
        options: { mediaError: secret },
        input: input({ action: "restore_revision", revisionId: REVISION_ID }),
      },
    ];
    for (const scenario of scenarios) {
      setupMutation(scenario.options);
      const { executeStudioWorkflow } = await load();
      const result = await executeStudioWorkflow(actor("editor", "u-ed"), scenario.input);
      expect(result, scenario.label).toEqual({ ok: false, error: "db_error" });
    }
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] workflow failed (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });

  it("revalidate lỗi sau khi đã ghi published: vẫn trả thành công, chỉ log tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("revalidate secret https://internal.example");
    const state = setupMutation({
      existingRows: [makeExisting({ status: "in_review", authorId: "u-author" })],
      revalidateError: secret,
    });
    const { executeStudioWorkflow } = await load();
    const result = await executeStudioWorkflow(actor("author", "u-author"), input({ action: "publish" }));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.status).toBe("published");
    expect(state.revalidateCalls).toHaveLength(1);
    expect(insertsOf(state, "audit_logs")).toHaveLength(1);
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] workflow revalidate failed (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("internal.example");
  });
});

describe("Hợp đồng workflow P3-07", () => {
  const root = resolve(__dirname, "../..");
  const read = (relative: string) => readFileSync(resolve(root, relative), "utf8");

  it("workflow-actions.ts là Server Action: use server, requireStudioUser ngoài try, Zod strict ở biên", () => {
    const source = read("src/features/studio/workflow-actions.ts");
    expect(source.startsWith('"use server";')).toBe(true);
    expect(source).toContain("requireStudioUser()");
    expect(source).toContain("parseStudioWorkflowInput");
    expect(source).toContain("executeStudioWorkflow");
    expect(source).not.toMatch(/service_role|SUPABASE_SERVICE/i);
    const requireIndex = source.indexOf("await requireStudioUser()");
    const parseIndex = source.indexOf("parseStudioWorkflowInput(");
    expect(requireIndex).toBeGreaterThan(-1);
    expect(parseIndex).toBeGreaterThan(requireIndex);
  });

  it("workflow-mutations.ts không tự gọi new Date(), không đọc secret, không nằm trong client bundle", () => {
    for (const file of [
      "workflow-model.ts",
      "workflow-schemas.ts",
      "workflow-mutations.ts",
      "workflow-queries.ts",
      "workflow-actions.ts",
    ]) {
      const source = read(`src/features/studio/${file}`);
      expect(source, file).not.toContain("new Date(");
      expect(source, file).not.toMatch(/service_role|SUPABASE_SERVICE/);
      expect(source.startsWith('"use client"'), file).toBe(false);
    }
    const model = read("src/features/studio/workflow-model.ts");
    expect(model).not.toMatch(/from "@\/db"|from "drizzle-orm"|from "@\/features\/auth\/session"/);
    expect(NOW.toISOString()).toBe("2026-12-22T03:00:00.000Z");
  });
});
