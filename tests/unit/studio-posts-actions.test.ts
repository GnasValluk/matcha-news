import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import { parseNewStudioPostInput } from "@/features/studio/post-schemas";
import {
  STUDIO_NEW_POST_INITIAL_STATE,
  type StudioNewPostActionState,
} from "@/features/studio/types";

const CATEGORY_ID = "11111111-1111-4111-8111-111111111111";

interface ActionSetupOptions {
  role?: AuthActor["role"];
  mutationResult?:
    | { ok: true; post: { id: string; slug: string; title: string } }
    | { ok: false; error: "forbidden" | "category_not_found" | "db_error" };
}

function makeForm(entries: Record<string, string>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(entries)) form.set(key, value);
  return form;
}

function setupAction(options: ActionSetupOptions = {}) {
  const state = {
    mutationCalls: [] as Array<{ actor: AuthActor; input: unknown }>,
    redirects: [] as string[],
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
  const redirectSentinel = new Error("NEXT_REDIRECT");

  vi.doMock("@/features/auth/session", () => ({
    requireStudioUser: async () => user,
    toAuthActor: (value: typeof user) => ({ id: value.id, role: value.profile.role }),
  }));
  vi.doMock("@/features/studio/posts-mutations", () => ({
    createStudioDraft: async (actorArg: AuthActor, input: unknown) => {
      state.mutationCalls.push({ actor: actorArg, input });
      return (
        options.mutationResult ?? {
          ok: true,
          post: { id: "p-new", slug: "tra-sua-mua-dong", title: "Trà sữa mùa đông" },
        }
      );
    },
  }));
  vi.doMock("next/navigation", () => ({
    redirect: (url: string) => {
      state.redirects.push(url);
      throw redirectSentinel;
    },
  }));
  return { state, redirectSentinel };
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/features/auth/session");
  vi.doUnmock("@/features/studio/posts-mutations");
  vi.doUnmock("next/navigation");
  vi.restoreAllMocks();
});

describe("createStudioPostAction — Server Action tạo bản nháp (P3-03)", () => {
  it("role dưới contributor (reader) bị từ chối ở server, không gọi mutation hay redirect", async () => {
    const { state } = setupAction({ role: "reader" });
    const actions = await import("@/features/studio/post-actions");
    const result = await actions.createStudioPostAction(
      STUDIO_NEW_POST_INITIAL_STATE,
      makeForm({ title: "Tiêu đề hợp lệ", categoryId: CATEGORY_ID }),
    );
    expect(result.status).toBe("error");
    expect(result.message).toContain("không đủ quyền");
    expect(state.mutationCalls).toEqual([]);
    expect(state.redirects).toEqual([]);
  });

  it("dữ liệu sai (thiếu tiêu đề/chuyên mục) → trả fieldErrors, không gọi mutation", async () => {
    const { state } = setupAction();
    const actions = await import("@/features/studio/post-actions");
    const result: StudioNewPostActionState = await actions.createStudioPostAction(
      STUDIO_NEW_POST_INITIAL_STATE,
      makeForm({ title: "ab", categoryId: "" }),
    );
    expect(result.status).toBe("error");
    expect(result.fieldErrors?.title).toBeTruthy();
    expect(result.fieldErrors?.categoryId).toBeTruthy();
    expect(result.message).toContain("kiểm tra lại");
    expect(state.mutationCalls).toEqual([]);
  });

  it("formData rỗng → lỗi validate thân thiện, không throw", async () => {
    const { state } = setupAction();
    const actions = await import("@/features/studio/post-actions");
    const result = await actions.createStudioPostAction(
      STUDIO_NEW_POST_INITIAL_STATE,
      new FormData(),
    );
    expect(result.status).toBe("error");
    expect(result.fieldErrors?.title).toBeTruthy();
    expect(state.mutationCalls).toEqual([]);
  });

  it("thành công: chỉ chuyển 4 trường đã validate (bỏ mọi trường quyền client gửi kèm) rồi redirect kèm cờ tạo mới", async () => {
    const { state, redirectSentinel } = setupAction();
    const actions = await import("@/features/studio/post-actions");
    await expect(
      actions.createStudioPostAction(
        STUDIO_NEW_POST_INITIAL_STATE,
        makeForm({
          title: "  Trà sữa mùa đông  ",
          slug: "",
          categoryId: CATEGORY_ID,
          dek: "  Một hai câu tóm tắt. ",
          status: "published",
          authorId: "u-khac",
          visibility: "private",
          noindex: "false",
        }),
      ),
    ).rejects.toBe(redirectSentinel);

    expect(state.mutationCalls).toEqual([
      {
        actor: { id: "u-ctv", role: "contributor" },
        input: {
          title: "Trà sữa mùa đông",
          slug: "",
          categoryId: CATEGORY_ID,
          dek: "Một hai câu tóm tắt.",
        },
      },
    ]);
    expect(state.redirects).toEqual(["/studio/bai-viet?tao=thanh-cong"]);
  });

  it("mutation báo forbidden → thông báo không đủ quyền, không redirect", async () => {
    const { state } = setupAction({ mutationResult: { ok: false, error: "forbidden" } });
    const actions = await import("@/features/studio/post-actions");
    const result = await actions.createStudioPostAction(
      STUDIO_NEW_POST_INITIAL_STATE,
      makeForm({ title: "Tiêu đề hợp lệ", categoryId: CATEGORY_ID }),
    );
    expect(result).toMatchObject({ status: "error", field: "form" });
    expect(result.message).toContain("không đủ quyền");
    expect(state.redirects).toEqual([]);
  });

  it("chuyên mục không còn tồn tại → lỗi gắn trường categoryId, không redirect", async () => {
    const { state } = setupAction({ mutationResult: { ok: false, error: "category_not_found" } });
    const actions = await import("@/features/studio/post-actions");
    const result = await actions.createStudioPostAction(
      STUDIO_NEW_POST_INITIAL_STATE,
      makeForm({ title: "Tiêu đề hợp lệ", categoryId: CATEGORY_ID }),
    );
    expect(result).toMatchObject({ status: "error", field: "categoryId" });
    expect(result.fieldErrors?.categoryId).toBeTruthy();
    expect(result.message).toContain("không còn tồn tại");
    expect(state.redirects).toEqual([]);
  });

  it("lỗi DB → thông báo chung thân thiện, không lộ chi tiết, không redirect", async () => {
    const { state } = setupAction({ mutationResult: { ok: false, error: "db_error" } });
    const actions = await import("@/features/studio/post-actions");
    const result = await actions.createStudioPostAction(
      STUDIO_NEW_POST_INITIAL_STATE,
      makeForm({ title: "Tiêu đề hợp lệ", categoryId: CATEGORY_ID }),
    );
    expect(result.status).toBe("error");
    expect(result.field).toBe("form");
    expect(result.message).toContain("Chưa tạo được bản nháp");
    expect(result.message).not.toMatch(/postgres|secret|stack/i);
    expect(state.redirects).toEqual([]);
  });

  it("parse input dùng lại đúng schema Zod đã test", () => {
    const parsed = parseNewStudioPostInput({
      title: "Tiêu đề hợp lệ",
      slug: "tieu-de",
      categoryId: CATEGORY_ID,
      dek: "",
    });
    expect(parsed.ok).toBe(true);
  });
});
