import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import type {
  ArchiveMediaResult,
  UpdateMediaMetadataInput,
  UpdateMediaMetadataResult,
} from "@/features/studio/media-mutations";
import type { StudioMediaActionState } from "@/features/studio/types";

const MEDIA_ID = "33333333-3333-4333-8333-333333333333";
const IDLE: StudioMediaActionState = { status: "idle" };

interface ActionSetupOptions {
  role?: AuthActor["role"];
  requireUserError?: Error;
  updateResult?: UpdateMediaMetadataResult;
  updateError?: Error;
  archiveResult?: ArchiveMediaResult;
  archiveError?: Error;
}

function setupAction(options: ActionSetupOptions = {}) {
  const state = {
    updateCalls: [] as Array<{ actor: AuthActor; input: UpdateMediaMetadataInput }>,
    archiveCalls: [] as Array<{ actor: AuthActor; mediaId: string }>,
    revalidateCalls: [] as string[],
    redirectCalls: [] as string[],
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
  vi.doMock("@/features/studio/media-mutations", () => ({
    updateMediaMetadata: async (actorArg: AuthActor, input: UpdateMediaMetadataInput) => {
      state.updateCalls.push({ actor: actorArg, input });
      if (options.updateError) throw options.updateError;
      return options.updateResult ?? { ok: true };
    },
    archiveMedia: async (actorArg: AuthActor, mediaId: string) => {
      state.archiveCalls.push({ actor: actorArg, mediaId });
      if (options.archiveError) throw options.archiveError;
      return (
        options.archiveResult ?? {
          ok: true,
          alreadyArchived: false,
          inUse: false,
          references: [],
        }
      );
    },
  }));
  vi.doMock("next/cache", () => ({
    revalidatePath: (path: string) => {
      state.revalidateCalls.push(path);
    },
  }));
  vi.doMock("next/navigation", () => ({
    redirect: (href: string) => {
      state.redirectCalls.push(href);
      throw new Error(`NEXT_REDIRECT;replace;${href}`);
    },
  }));
  return state;
}

function metadataForm(overrides: Record<string, string> = {}): FormData {
  const form = new FormData();
  form.set("mediaId", MEDIA_ID);
  form.set("altText", "  Ly trà xanh  ");
  form.set("caption", "  Chú thích ảnh  ");
  form.set("credit", "  Ảnh: Tác giả  ");
  for (const [key, value] of Object.entries(overrides)) form.set(key, value);
  return form;
}

function archiveForm(mediaId = MEDIA_ID): FormData {
  const form = new FormData();
  form.set("mediaId", mediaId);
  return form;
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/features/auth/session");
  vi.doUnmock("@/features/studio/media-mutations");
  vi.doUnmock("next/cache");
  vi.doUnmock("next/navigation");
  vi.restoreAllMocks();
});

describe("updateStudioMediaAction — sửa mô tả ảnh (P3-05)", () => {
  it("requireStudioUser ném redirect thì lan ra ngoài, không bị nuốt thành lỗi db_error", async () => {
    const sentinel = new Error("NEXT_REDIRECT;replace;/dang-nhap");
    const state = setupAction({ requireUserError: sentinel });
    const actions = await import("@/features/studio/media-actions");
    await expect(actions.updateStudioMediaAction(IDLE, metadataForm())).rejects.toBe(sentinel);
    expect(state.updateCalls).toEqual([]);
  });

  it("reader bị chặn ở server, không gọi mutation", async () => {
    const state = setupAction({ role: "reader" });
    const actions = await import("@/features/studio/media-actions");
    const result = await actions.updateStudioMediaAction(IDLE, metadataForm());
    expect(result).toMatchObject({ status: "error" });
    if (result.status === "error") {
      expect(result.message).toContain("chỉ được sửa mô tả ảnh");
    }
    expect(state.updateCalls).toEqual([]);
    expect(state.revalidateCalls).toEqual([]);
  });

  it("form sai (mediaId lạ / alt quá dài): trả fieldErrors, không gọi mutation", async () => {
    const state = setupAction();
    const actions = await import("@/features/studio/media-actions");

    const badId = await actions.updateStudioMediaAction(IDLE, metadataForm({ mediaId: "bad" }));
    expect(badId).toMatchObject({ status: "error", message: "Dữ liệu ảnh không hợp lệ." });

    const tooLong = await actions.updateStudioMediaAction(
      IDLE,
      metadataForm({ altText: "x".repeat(301) }),
    );
    expect(tooLong.status).toBe("error");
    if (tooLong.status === "error") {
      expect(tooLong.message).toContain("chưa hợp lệ");
      expect(tooLong.fieldErrors?.altText).toContain("300");
    }
    expect(state.updateCalls).toEqual([]);
  });

  it("hợp lệ: chỉ chuyển actor đã xác thực + dữ liệu đã trim, revalidate thư viện, trả thành công", async () => {
    const state = setupAction();
    const actions = await import("@/features/studio/media-actions");
    const result = await actions.updateStudioMediaAction(IDLE, metadataForm());
    expect(result).toEqual({ status: "success", message: "Đã lưu mô tả ảnh." });
    expect(state.updateCalls).toEqual([
      {
        actor: { id: "u-ctv", role: "contributor" },
        input: {
          mediaId: MEDIA_ID,
          altText: "Ly trà xanh",
          caption: "Chú thích ảnh",
          credit: "Ảnh: Tác giả",
        },
      },
    ]);
    expect(state.revalidateCalls).toEqual(["/studio/media"]);
  });

  it("mọi lỗi nghiệp vụ từ mutation được map sang thông báo tiếng Việt thân thiện", async () => {
    const expected: Record<"forbidden" | "not_found" | "db_error", RegExp> = {
      forbidden: /chỉ được sửa mô tả ảnh/,
      not_found: /không còn tồn tại/,
      db_error: /Chưa lưu được mô tả ảnh/,
    };
    for (const error of Object.keys(expected) as Array<keyof typeof expected>) {
      vi.resetModules();
      const state = setupAction({ updateResult: { ok: false, error } });
      const actions = await import("@/features/studio/media-actions");
      const result = await actions.updateStudioMediaAction(IDLE, metadataForm());
      expect(result.status, error).toBe("error");
      if (result.status !== "error") continue;
      expect(result.message, error).toMatch(expected[error]);
      expect(result.message, error).not.toMatch(/postgres|secret|stack|Error:/i);
      expect(state.revalidateCalls).toEqual([]);
    }
  });

  it("mutation ném exception: trả db_error an toàn, chỉ log tên lỗi, không lộ secret", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("postgres://user:secret@example.invalid/db");
    setupAction({ updateError: secret });
    const actions = await import("@/features/studio/media-actions");
    const result = await actions.updateStudioMediaAction(IDLE, metadataForm());
    expect(result.status).toBe("error");
    if (result.status === "error") expect(result.message).toContain("Chưa lưu được mô tả ảnh");
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("media update action failed (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
  });
});

describe("archiveStudioMediaAction — lưu trữ (xoá mềm) ảnh (P3-05)", () => {
  it("requireStudioUser ném redirect thì lan ra ngoài", async () => {
    const sentinel = new Error("NEXT_REDIRECT;replace;/dang-nhap");
    const state = setupAction({ requireUserError: sentinel });
    const actions = await import("@/features/studio/media-actions");
    await expect(actions.archiveStudioMediaAction(IDLE, archiveForm())).rejects.toBe(sentinel);
    expect(state.archiveCalls).toEqual([]);
  });

  it("reader bị chặn; mediaId sai bị từ chối trước khi gọi mutation", async () => {
    const state = setupAction({ role: "reader" });
    const actions = await import("@/features/studio/media-actions");
    expect(await actions.archiveStudioMediaAction(IDLE, archiveForm())).toMatchObject({
      status: "error",
    });
    expect(state.archiveCalls).toEqual([]);

    vi.resetModules();
    const state2 = setupAction();
    const actions2 = await import("@/features/studio/media-actions");
    const bad = await actions2.archiveStudioMediaAction(IDLE, archiveForm("khong-phai-uuid"));
    expect(bad).toEqual({ status: "error", message: "Mã ảnh không hợp lệ." });
    expect(state2.archiveCalls).toEqual([]);
  });

  it("lỗi nghiệp vụ forbidden/not_found/db_error được map thông báo tiếng Việt", async () => {
    const expected: Record<"forbidden" | "not_found" | "db_error", RegExp> = {
      forbidden: /chỉ được lưu trữ ảnh/,
      not_found: /không còn tồn tại/,
      db_error: /Chưa lưu trữ được ảnh/,
    };
    for (const error of Object.keys(expected) as Array<keyof typeof expected>) {
      vi.resetModules();
      setupAction({ archiveResult: { ok: false, error } });
      const actions = await import("@/features/studio/media-actions");
      const result = await actions.archiveStudioMediaAction(IDLE, archiveForm());
      expect(result.status, error).toBe("error");
      if (result.status !== "error") continue;
      expect(result.message, error).toMatch(expected[error]);
    }
  });

  it("thành công: redirect sang tab Đã lưu trữ kèm ?luu-tru=<uuid>", async () => {
    const state = setupAction();
    const actions = await import("@/features/studio/media-actions");
    await expect(actions.archiveStudioMediaAction(IDLE, archiveForm())).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(state.archiveCalls).toEqual([
      { actor: { id: "u-ctv", role: "contributor" }, mediaId: MEDIA_ID },
    ]);
    expect(state.redirectCalls).toEqual([`/studio/media?status=archived&luu-tru=${MEDIA_ID}`]);
  });

  it("mutation ném exception: trả db_error an toàn, không redirect, chỉ log tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("postgres://user:secret@example.invalid/db");
    const state = setupAction({ archiveError: secret });
    const actions = await import("@/features/studio/media-actions");
    const result = await actions.archiveStudioMediaAction(IDLE, archiveForm());
    expect(result.status).toBe("error");
    if (result.status === "error") expect(result.message).toContain("Chưa lưu trữ được ảnh");
    expect(state.redirectCalls).toEqual([]);
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("media archive action failed (Error)");
    expect(logged).not.toContain("secret");
  });
});
