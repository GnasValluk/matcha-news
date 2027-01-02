import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import type {
  StudioWorkflowError,
  StudioWorkflowRequest,
  StudioWorkflowResult,
} from "@/features/studio/types";
import {
  STUDIO_WORKFLOW_NOTE_MAX,
  STUDIO_WORKFLOW_REVISION_NOTE_MAX,
} from "@/features/studio/types";

const POST_ID = "22222222-2222-4222-8222-222222222222";
const REVISION_ID = "55555555-5555-4555-8555-555555555555";

function makePayload(overrides: Record<string, unknown> = {}) {
  return {
    postId: POST_ID,
    action: "submit_review",
    note: "  Nhờ biên tập xem giúp  ",
    ...overrides,
  };
}

function makeSuccess(): Extract<StudioWorkflowResult, { ok: true }> {
  return {
    ok: true,
    action: "submit_review",
    status: "in_review",
    statusLabel: "Chờ duyệt",
    revisionId: "rev-1",
    redirectTo: "/studio/bai-viet?cap-nhat=submit_review",
  };
}

interface ActionSetupOptions {
  role?: AuthActor["role"];
  requireUserError?: Error;
  mutationResult?: StudioWorkflowResult;
  mutationError?: Error;
}

function setupAction(options: ActionSetupOptions = {}) {
  const state = {
    mutationCalls: [] as Array<{ actor: AuthActor; input: StudioWorkflowRequest }>,
  };
  const user = {
    id: "u-ctv",
    email: "ctv@matchanews.example",
    profile: {
      id: "u-ctv",
      role: options.role ?? ("contributor" as AuthActor["role"]),
      username: "ctv_mau",
      displayName: "Cộng Tác Viên Mẫu",
      slug: "ctv-mau",
    },
  };
  vi.doMock("@/features/auth/session", () => ({
    requireStudioUser: async () => {
      if (options.requireUserError) throw options.requireUserError;
      return user;
    },
    toAuthActor: (value: typeof user) => ({ id: value.id, role: value.profile.role }),
  }));
  vi.doMock("@/features/studio/workflow-mutations", () => ({
    executeStudioWorkflow: async (actorArg: AuthActor, input: StudioWorkflowRequest) => {
      state.mutationCalls.push({ actor: actorArg, input });
      if (options.mutationError) throw options.mutationError;
      return options.mutationResult ?? makeSuccess();
    },
  }));
  return state;
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/features/auth/session");
  vi.doUnmock("@/features/studio/workflow-mutations");
  vi.restoreAllMocks();
});

describe("runStudioWorkflowAction — Server Action workflow (P3-07)", () => {
  it("requireStudioUser ném redirect/exception thì lan ra ngoài, không bị nuốt thành db_error", async () => {
    const redirectSentinel = new Error("NEXT_REDIRECT;replace;/dang-nhap");
    const state = setupAction({ requireUserError: redirectSentinel });
    const actions = await import("@/features/studio/workflow-actions");
    await expect(actions.runStudioWorkflowAction(makePayload())).rejects.toBe(redirectSentinel);
    expect(state.mutationCalls).toEqual([]);
  });

  it("payload sai hoặc kèm trường quyền/nội dung/trạng thái lạ → invalid_input, không gọi mutation", async () => {
    const state = setupAction();
    const actions = await import("@/features/studio/workflow-actions");
    const invalidInputs: unknown[] = [
      null,
      undefined,
      "string",
      [],
      {},
      makePayload({ postId: "post-1" }),
      makePayload({ action: "delete_post" }),
      makePayload({ role: "admin" }),
      makePayload({ status: "published" }),
      makePayload({ authorId: "u-khac" }),
      makePayload({ editorId: "u-ed" }),
      makePayload({ contentJson: { type: "doc", content: [] } }),
      makePayload({ contentVersion: 5 }),
      makePayload({ publishedAt: "2026-12-22T03:00:00.000Z" }),
      makePayload({ redirectTo: "/studio" }),
      { postId: POST_ID, action: "request_changes" },
      { postId: POST_ID, action: "request_changes", note: "   " },
      makePayload({ action: "schedule" }),
      makePayload({ action: "schedule", scheduledForLocal: "ngay-mai" }),
      makePayload({ action: "restore_revision" }),
      makePayload({ action: "restore_revision", revisionId: "rev-1" }),
      makePayload({ note: "x".repeat(STUDIO_WORKFLOW_NOTE_MAX + 1) }),
      makePayload({
        action: "save_revision",
        note: "x".repeat(STUDIO_WORKFLOW_REVISION_NOTE_MAX + 1),
      }),
    ];
    for (const input of invalidInputs) {
      const result = await actions.runStudioWorkflowAction(input);
      expect(result.ok, JSON.stringify(input)?.slice(0, 100)).toBe(false);
      if (result.ok) continue;
      expect(result.error).toBe("invalid_input");
      expect(result.message).toMatch(/(?:chưa|không) hợp lệ/i);
      expect(result.message).not.toMatch(/Error:|postgres|stack/i);
    }
    expect(state.mutationCalls).toEqual([]);
  });

  it("lỗi theo ô từ Zod được trả về UI đúng ô (note, scheduledForLocal, revisionId)", async () => {
    const state = setupAction();
    const actions = await import("@/features/studio/workflow-actions");
    const cases: Array<{ input: Record<string, unknown>; field: string }> = [
      { input: makePayload({ postId: "bad" }), field: "postId" },
      { input: { postId: POST_ID, action: "request_changes" }, field: "note" },
      {
        input: makePayload({ action: "save_revision", note: "x".repeat(STUDIO_WORKFLOW_REVISION_NOTE_MAX + 1) }),
        field: "note",
      },
      { input: makePayload({ action: "schedule", scheduledForLocal: "2026-02-31T10:00" }), field: "scheduledForLocal" },
      { input: makePayload({ action: "schedule", scheduledForLocal: "" }), field: "scheduledForLocal" },
      { input: makePayload({ action: "restore_revision", revisionId: "rev-1" }), field: "revisionId" },
    ];
    for (const testCase of cases) {
      const result = await actions.runStudioWorkflowAction(testCase.input);
      expect(result.ok, testCase.field).toBe(false);
      if (result.ok) continue;
      expect(result.error).toBe("invalid_input");
      expect(result.fieldErrors?.[testCase.field as keyof typeof result.fieldErrors], testCase.field).toBeTruthy();
    }
    expect(state.mutationCalls).toEqual([]);
  });

  it("hợp lệ: chỉ chuyển actor đã xác thực + payload đã chuẩn hoá (trim, bỏ trường không dùng cho hành động)", async () => {
    const state = setupAction();
    const actions = await import("@/features/studio/workflow-actions");
    const result = await actions.runStudioWorkflowAction(makePayload());
    expect(result).toEqual(makeSuccess());
    expect(state.mutationCalls).toHaveLength(1);
    const [call] = state.mutationCalls;
    expect(call?.actor).toEqual({ id: "u-ctv", role: "contributor" });
    expect(call?.input).toEqual({
      postId: POST_ID,
      action: "submit_review",
      note: "Nhờ biên tập xem giúp",
    });

    vi.resetModules();
    const state2 = setupAction({ role: "editor" });
    const actions2 = await import("@/features/studio/workflow-actions");
    await actions2.runStudioWorkflowAction({
      postId: POST_ID,
      action: "schedule",
      scheduledForLocal: " 2026-12-25T09:30 ",
      revisionId: REVISION_ID,
    });
    expect(state2.mutationCalls[0]?.actor).toEqual({ id: "u-ctv", role: "editor" });
    expect(state2.mutationCalls[0]?.input).toEqual({
      postId: POST_ID,
      action: "schedule",
      scheduledForLocal: "2026-12-25T09:30",
    });

    vi.resetModules();
    const state3 = setupAction();
    const actions3 = await import("@/features/studio/workflow-actions");
    await actions3.runStudioWorkflowAction({
      postId: POST_ID,
      action: "restore_revision",
      revisionId: ` ${REVISION_ID} `,
    });
    expect(state3.mutationCalls[0]?.input).toEqual({
      postId: POST_ID,
      action: "restore_revision",
      revisionId: REVISION_ID,
    });
  });

  it("mọi lỗi nghiệp vụ từ mutation được map sang thông báo tiếng Việt; giữ message/fieldErrors/blocking khi có", async () => {
    const expected: Record<StudioWorkflowError, RegExp> = {
      invalid_input: /chưa hợp lệ/i,
      forbidden: /không đủ quyền thực hiện thao tác này/i,
      not_found: /không còn tồn tại/i,
      invalid_transition: /Không thể thực hiện thao tác này ở trạng thái hiện tại/i,
      not_ready: /chưa đạt đủ điều kiện bắt buộc/i,
      invalid_schedule: /Thời gian lên lịch chưa hợp lệ/i,
      revision_not_found: /không còn tồn tại/i,
      invalid_content: /không còn hợp lệ/i,
      db_error: /Chưa thực hiện được thao tác lên máy chủ/i,
    };
    for (const error of Object.keys(expected) as StudioWorkflowError[]) {
      vi.resetModules();
      const extra =
        error === "not_ready"
          ? { blocking: ["Đoạn mở đầu", "Meta description"], message: "Còn 2 mục bắt buộc." }
          : error === "invalid_schedule"
            ? { fieldErrors: { scheduledForLocal: "Thời gian lên lịch phải ở tương lai." }, message: "Thời gian lên lịch phải ở tương lai." }
            : error === "invalid_transition"
              ? { message: "Trạng thái bài đã thay đổi ở nơi khác. Tải lại trang rồi thử lại nhé." }
              : {};
      const state = setupAction({
        mutationResult: { ok: false, error, ...extra },
      });
      const actions = await import("@/features/studio/workflow-actions");
      const result = await actions.runStudioWorkflowAction(makePayload());
      expect(result.ok, error).toBe(false);
      if (result.ok) continue;
      expect(result.error, error).toBe(error);
      if (extra.message) {
        expect(result.message, error).toBe(extra.message);
      } else {
        expect(result.message, error).toMatch(expected[error]);
      }
      expect(result.message, error).not.toMatch(/postgres|secret|stack|Error:/i);
      if (error === "not_ready") {
        expect(result.blocking).toEqual(["Đoạn mở đầu", "Meta description"]);
      } else if (error === "invalid_schedule") {
        expect(result.fieldErrors).toEqual({
          scheduledForLocal: "Thời gian lên lịch phải ở tương lai.",
        });
        expect(result).not.toHaveProperty("blocking");
      } else {
        expect(result).not.toHaveProperty("fieldErrors");
        expect(result).not.toHaveProperty("blocking");
      }
      expect(state.mutationCalls).toHaveLength(1);
    }
  });

  it("mutation ném exception (mất DB đột ngột): trả db_error an toàn, chỉ log tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("postgres://user:secret@example.invalid/db");
    setupAction({ mutationError: secret });
    const actions = await import("@/features/studio/workflow-actions");
    const result = await actions.runStudioWorkflowAction(makePayload());
    expect(result).toEqual({
      ok: false,
      error: "db_error",
      message: expect.stringContaining("Chưa thực hiện được thao tác lên máy chủ"),
    });
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] workflow action failed (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });
});
