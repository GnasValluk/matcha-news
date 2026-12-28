import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import type { StudioAutosaveError, StudioAutosaveResult } from "@/features/studio/types";

const POST_ID = "22222222-2222-4222-8222-222222222222";
const DOC = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "Nội dung hợp lệ." }] },
  ],
};

interface ActionSetupOptions {
  role?: AuthActor["role"];
  requireUserError?: Error;
  mutationResult?: StudioAutosaveResult;
  mutationError?: Error;
}

function setupAction(options: ActionSetupOptions = {}) {
  const state = {
    mutationCalls: [] as Array<{ actor: AuthActor; input: unknown }>,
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
  vi.doMock("@/features/studio/editor-mutations", () => ({
    saveStudioPostDraft: async (actorArg: AuthActor, input: unknown) => {
      state.mutationCalls.push({ actor: actorArg, input });
      if (options.mutationError) throw options.mutationError;
      return (
        options.mutationResult ?? {
          ok: true,
          version: 4,
          savedAt: "2026-12-20T03:30:00.000Z",
          readingMinutes: 1,
          wordCount: 12,
        }
      );
    },
  }));
  return state;
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/features/auth/session");
  vi.doUnmock("@/features/studio/editor-mutations");
  vi.restoreAllMocks();
});

describe("autosaveStudioPostAction — Server Action lưu nội dung editor (P3-04)", () => {
  it("requireStudioUser ném redirect/exception thì lan ra ngoài, không bị nuốt thành lỗi db_error", async () => {
    const redirectSentinel = new Error("NEXT_REDIRECT;replace;/dang-nhap");
    const state = setupAction({ requireUserError: redirectSentinel });
    const actions = await import("@/features/studio/editor-actions");
    await expect(
      actions.autosaveStudioPostAction({
        postId: POST_ID,
        expectedVersion: 1,
        contentJson: DOC,
      }),
    ).rejects.toBe(redirectSentinel);
    expect(state.mutationCalls).toEqual([]);
  });

  it("role dưới contributor (reader) bị chặn ở server, không gọi mutation", async () => {
    const state = setupAction({ role: "reader" });
    const actions = await import("@/features/studio/editor-actions");
    const result = await actions.autosaveStudioPostAction({
      postId: POST_ID,
      expectedVersion: 1,
      contentJson: DOC,
    });
    expect(result).toMatchObject({ ok: false, error: "forbidden" });
    if (!result.ok) expect(result.message).toContain("không đủ quyền");
    expect(state.mutationCalls).toEqual([]);
  });

  it("payload sai hoặc kèm trường quyền/HTML lạ → invalid_input, không gọi mutation", async () => {
    const state = setupAction();
    const actions = await import("@/features/studio/editor-actions");
    const invalidInputs: unknown[] = [
      null,
      "string",
      [],
      {},
      { postId: "bad", expectedVersion: 1, contentJson: DOC },
      { postId: POST_ID, expectedVersion: 0, contentJson: DOC },
      { postId: POST_ID, expectedVersion: 1, contentJson: DOC, contentHtml: "<p>HTML thô</p>" },
      { postId: POST_ID, expectedVersion: 1, contentJson: DOC, status: "published" },
      { postId: POST_ID, expectedVersion: 1, contentJson: DOC, authorId: "u-khac" },
      { postId: POST_ID, expectedVersion: 1, contentJson: DOC, visibility: "private" },
      { postId: POST_ID, expectedVersion: 1, contentJson: DOC, publishedAt: "2026-01-01T00:00:00Z" },
      { postId: POST_ID, expectedVersion: 1, contentJson: DOC, slug: "slug-moi" },
      { postId: POST_ID, expectedVersion: 1, contentJson: DOC, title: "x".repeat(181) },
    ];
    for (const input of invalidInputs) {
      const result = await actions.autosaveStudioPostAction(input);
      expect(result.ok, JSON.stringify(input)?.slice(0, 80)).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("invalid_input");
        expect(result.message).toBe("Dữ liệu lưu bài không hợp lệ.");
      }
    }
    expect(state.mutationCalls).toEqual([]);
  });

  it("hợp lệ: chỉ chuyển actor đã xác thực + 5 trường đã parse/trim (bỏ mọi trường lạ) và trả nguyên kết quả thành công", async () => {
    const state = setupAction();
    const actions = await import("@/features/studio/editor-actions");
    const result = await actions.autosaveStudioPostAction({
      postId: `  ${POST_ID}  `,
      expectedVersion: 3,
      title: "  Tiêu đề mới  ",
      dek: "  Mô tả ngắn  ",
      contentJson: DOC,
    });
    expect(result).toEqual({
      ok: true,
      version: 4,
      savedAt: "2026-12-20T03:30:00.000Z",
      readingMinutes: 1,
      wordCount: 12,
    });
    expect(state.mutationCalls).toEqual([
      {
        actor: { id: "u-ctv", role: "contributor" },
        input: {
          postId: POST_ID,
          expectedVersion: 3,
          title: "Tiêu đề mới",
          dek: "Mô tả ngắn",
          contentJson: DOC,
        },
      },
    ]);
  });

  it("mọi lỗi nghiệp vụ từ mutation được map sang thông báo tiếng Việt thân thiện; conflict giữ currentVersion", async () => {
    const expected: Record<StudioAutosaveError, RegExp> = {
      invalid_input: /không hợp lệ/i,
      forbidden: /không đủ quyền/i,
      not_found: /không còn tồn tại/i,
      invalid_content: /chưa hợp lệ/i,
      conflict: /đã được thay đổi ở nơi khác/i,
      db_error: /Chưa lưu được lên máy chủ/i,
    };
    for (const error of Object.keys(expected) as StudioAutosaveError[]) {
      vi.resetModules();
      const state = setupAction({
        mutationResult:
          error === "conflict"
            ? { ok: false, error, currentVersion: 9 }
            : { ok: false, error },
      });
      const actions = await import("@/features/studio/editor-actions");
      const result = await actions.autosaveStudioPostAction({
        postId: POST_ID,
        expectedVersion: 3,
        contentJson: DOC,
      });
      expect(result.ok, error).toBe(false);
      if (result.ok) continue;
      expect(result.error, error).toBe(error);
      expect(result.message, error).toMatch(expected[error]);
      expect(result.message, error).not.toMatch(/postgres|secret|stack|Error:/i);
      if (error === "conflict") expect(result.currentVersion).toBe(9);
      else expect(result).not.toHaveProperty("currentVersion");
      expect(state.mutationCalls).toHaveLength(1);
    }
  });

  it("mutation ném exception (mất DB đột ngột): trả db_error an toàn, chỉ log tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("postgres://user:secret@example.invalid/db");
    setupAction({ mutationError: secret });
    const actions = await import("@/features/studio/editor-actions");
    const result = await actions.autosaveStudioPostAction({
      postId: POST_ID,
      expectedVersion: 1,
      contentJson: DOC,
    });
    expect(result).toEqual({
      ok: false,
      error: "db_error",
      message: expect.stringContaining("Chưa lưu được lên máy chủ"),
    });
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] autosave action failed (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });
});
