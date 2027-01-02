import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";
import type { UserRole } from "@/features/auth/roles";
import type {
  ContributorApplicationFormState,
  ContributorWithdrawResult,
  ContributionsModeUpdateResult,
  StudioApplicationReviewRequest,
  StudioApplicationReviewResult,
  StudioMemberRoleRequest,
  StudioMemberRoleResult,
} from "@/features/contributors/types";
import {
  CONTRIBUTOR_PUBLIC_PATH,
  STUDIO_APPLICATIONS_PATH,
  STUDIO_MEMBERS_PATH,
} from "@/features/contributors/types";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const TARGET_ID = "22222222-2222-4222-8222-222222222222";
const APPLICATION_ID = "33333333-3333-4333-8333-333333333333";

const VALID_MESSAGE =
  "Mình là Nguyễn An, viết về công nghệ và muốn gửi bài phân tích sản phẩm AI cho tạp chí.";
const IDLE: ContributorApplicationFormState = { status: "idle" };

function makeUser(role: UserRole = "reader") {
  return {
    id: USER_ID,
    email: "an@matchanews.example",
    profile: {
      id: USER_ID,
      role,
      username: "nguyen_an",
      displayName: "Nguyễn An",
      slug: "nguyen-an",
    },
  };
}

interface ActionSetupOptions {
  role?: UserRole;
  guest?: boolean;
  studioError?: Error;
  headersError?: Error;
  ip?: string;
  submitResult?: Awaited<ReturnType<typeof import("@/features/contributors/mutations").submitContributorApplication>>;
  submitError?: Error;
  withdrawResult?: ContributorWithdrawResult;
  withdrawError?: Error;
  reviewResult?: StudioApplicationReviewResult;
  reviewError?: Error;
  modeResult?: ContributionsModeUpdateResult;
  modeError?: Error;
  roleResult?: StudioMemberRoleResult;
  roleError?: Error;
}

async function setupAction(options: ActionSetupOptions = {}) {
  vi.resetModules();
  const user = makeUser(options.role ?? "reader");
  const state = {
    submitCalls: [] as Array<{
      actor: AuthActor;
      input: Parameters<
        typeof import("@/features/contributors/mutations").submitContributorApplication
      >[1];
    }>,
    withdrawCalls: [] as AuthActor[],
    reviewCalls: [] as Array<{ actor: AuthActor; input: StudioApplicationReviewRequest }>,
    modeCalls: [] as Array<{ actor: AuthActor; mode: string }>,
    roleCalls: [] as Array<{ actor: AuthActor; input: StudioMemberRoleRequest }>,
    revalidatePaths: [] as string[],
  };

  vi.doMock("@/features/auth/session", () => ({
    getAuthenticatedUser: async () => (options.guest ? null : user),
    requireStudioUser: async () => {
      if (options.studioError) throw options.studioError;
      return user;
    },
    toAuthActor: (value: { id: string; profile: { role: UserRole } }) => ({
      id: value.id,
      role: value.profile.role,
    }),
  }));

  vi.doMock("@/features/contributors/mutations", () => ({
    submitContributorApplication: async (actorArg: AuthActor, input: unknown) => {
      state.submitCalls.push({ actor: actorArg, input: input as never });
      if (options.submitError) throw options.submitError;
      return options.submitResult ?? { ok: true, applicationId: APPLICATION_ID };
    },
    withdrawContributorApplication: async (actorArg: AuthActor) => {
      state.withdrawCalls.push(actorArg);
      if (options.withdrawError) throw options.withdrawError;
      return options.withdrawResult ?? { ok: true };
    },
    reviewContributorApplication: async (actorArg: AuthActor, input: StudioApplicationReviewRequest) => {
      state.reviewCalls.push({ actor: actorArg, input });
      if (options.reviewError) throw options.reviewError;
      return (
        options.reviewResult ?? {
          ok: true,
          applicationId: APPLICATION_ID,
          action: input.action,
          status: input.action === "approve" ? "approved" : "rejected",
          applicantId: TARGET_ID,
          applicantName: "Nguyễn An",
          applicantRole: "reader",
          newRole: "contributor",
        }
      );
    },
    updateContributionsMode: async (actorArg: AuthActor, mode: string) => {
      state.modeCalls.push({ actor: actorArg, mode });
      if (options.modeError) throw options.modeError;
      return options.modeResult ?? { ok: true, mode };
    },
    changeStudioMemberRole: async (actorArg: AuthActor, input: StudioMemberRoleRequest) => {
      state.roleCalls.push({ actor: actorArg, input });
      if (options.roleError) throw options.roleError;
      return (
        options.roleResult ?? {
          ok: true,
          userId: input.userId,
          role: input.role,
          previousRole: "reader",
        }
      );
    },
  }));

  vi.doMock("next/cache", () => ({
    revalidatePath: (path: string) => {
      state.revalidatePaths.push(path);
    },
  }));

  vi.doMock("next/headers", () => ({
    headers: async () => {
      if (options.headersError) throw options.headersError;
      return new Headers({ "x-forwarded-for": options.ip ?? "203.0.113.7" });
    },
  }));

  const actions = await import("@/features/contributors/actions");
  return { actions, state };
}

function applicationForm(overrides: Record<string, string> = {}): FormData {
  const form = new FormData();
  form.set("message", VALID_MESSAGE);
  form.set("sampleUrls", "https://vidu.vn/a\nhttps://vidu.vn/a\n");
  for (const [key, value] of Object.entries(overrides)) form.set(key, value);
  return form;
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/features/auth/session");
  vi.doUnmock("@/features/contributors/mutations");
  vi.doUnmock("next/cache");
  vi.doUnmock("next/headers");
  vi.restoreAllMocks();
});

/* -------------------------------------------------------------------------- */
/* 1. submitContributorApplicationAction                                      */
/* -------------------------------------------------------------------------- */

describe("submitContributorApplicationAction — gửi đơn công khai (P3-08)", () => {
  it("honeypot website có giá trị → trả thành công giả, không xác thực/không ghi DB", async () => {
    const { actions, state } = await setupAction();
    const result = await actions.submitContributorApplicationAction(
      IDLE,
      applicationForm({ website: "https://spam.example" }),
    );
    expect(result.status).toBe("success");
    expect(result.message).toContain("Đã gửi đơn xin cộng tác");
    expect(state.submitCalls).toHaveLength(0);
    expect(state.revalidatePaths).toEqual([]);
  });

  it("khách chưa đăng nhập → yêu cầu đăng nhập trước, không gọi mutation", async () => {
    const { actions, state } = await setupAction({ guest: true });
    const result = await actions.submitContributorApplicationAction(IDLE, applicationForm());
    expect(result).toEqual({
      status: "error",
      message: "Bạn cần đăng nhập bằng tài khoản Độc giả trước khi gửi đơn cộng tác.",
    });
    expect(state.submitCalls).toHaveLength(0);
    expect(state.revalidatePaths).toEqual([]);
  });

  it("dữ liệu sai (quá ngắn, quá dài, URL không hợp lệ) → fieldErrors, không gọi mutation", async () => {
    const { actions, state } = await setupAction();

    const tooShort = await actions.submitContributorApplicationAction(
      IDLE,
      applicationForm({ message: "quá ngắn" }),
    );
    expect(tooShort.status).toBe("error");
    expect(tooShort.message).toBe("Bạn kiểm tra lại các ô được đánh dấu.");
    expect(tooShort.fieldErrors?.message).toBeTruthy();

    const tooLong = await actions.submitContributorApplicationAction(
      IDLE,
      applicationForm({ message: "x".repeat(2050) }),
    );
    expect(tooLong.status).toBe("error");
    expect(tooLong.fieldErrors?.message).toContain("2000");

    const badUrl = await actions.submitContributorApplicationAction(
      IDLE,
      applicationForm({ sampleUrls: "javascript:alert(1)" }),
    );
    expect(badUrl.status).toBe("error");
    expect(badUrl.fieldErrors?.sampleUrls).toBeTruthy();

    expect(state.submitCalls).toHaveLength(0);
    expect(state.revalidatePaths).toEqual([]);
  });

  it("thành công: gọi mutation với actor + nội dung đã chuẩn hoá, revalidate /cong-tac", async () => {
    const { actions, state } = await setupAction({ role: "reader" });
    const result = await actions.submitContributorApplicationAction(
      IDLE,
      applicationForm({ message: `  ${VALID_MESSAGE}  `, sampleUrls: " https://vidu.vn/a \n" }),
    );
    expect(result).toEqual({
      status: "success",
      message: "Đã gửi đơn xin cộng tác. Tòa soạn sẽ phản hồi qua email của bạn.",
    });
    expect(state.submitCalls).toEqual([
      {
        actor: { id: USER_ID, role: "reader" },
        input: {
          message: VALID_MESSAGE,
          sampleUrls: ["https://vidu.vn/a"],
          applicantName: "Nguyễn An",
          applicantEmail: "an@matchanews.example",
        },
      },
    ]);
    expect(state.revalidatePaths).toEqual([CONTRIBUTOR_PUBLIC_PATH]);
  });

  it("lỗi nghiệp vụ từ mutation: mode_closed / already_pending / forbidden / db_error → thông báo thân thiện, không revalidate", async () => {
    const cases: Array<{
      result: NonNullable<ActionSetupOptions["submitResult"]>;
      expected: RegExp;
    }> = [
      {
        result: { ok: false, error: "mode_closed" },
        expected: /Cổng nhận đơn cộng tác đang tạm đóng.*theo dõi thông báo/,
      },
      {
        result: { ok: false, error: "already_pending" },
        expected: /đã có một đơn cộng tác đang chờ duyệt.*chờ tòa soạn phản hồi/,
      },
      {
        result: { ok: false, error: "forbidden" },
        expected: /Chỉ tài khoản Độc giả mới gửi được đơn/,
      },
      {
        result: { ok: false, error: "db_error" },
        expected: /Chưa thực hiện được thao tác lên máy chủ/,
      },
    ];
    for (const testCase of cases) {
      const { actions, state } = await setupAction({ submitResult: testCase.result });
      const formResult = await actions.submitContributorApplicationAction(IDLE, applicationForm());
      expect(formResult.status, testCase.result.ok ? "" : testCase.result.error).toBe("error");
      expect(formResult.message).toMatch(testCase.expected);
      expect(formResult.message).not.toMatch(/Error:|postgres|stack/i);
      expect(state.revalidatePaths).toEqual([]);
      expect(state.submitCalls).toHaveLength(1);
    }
  });

  it("rate limit: 5 đơn / 10 phút / tài khoản+IP; lượt thứ 6 bị chặn trước khi gọi mutation", async () => {
    const { actions, state } = await setupAction({ ip: "203.0.113.9" });
    for (let index = 0; index < 5; index += 1) {
      const result = await actions.submitContributorApplicationAction(IDLE, applicationForm());
      expect(result.status, `lượt ${index + 1}`).toBe("success");
    }
    const blocked = await actions.submitContributorApplicationAction(IDLE, applicationForm());
    expect(blocked).toEqual({
      status: "error",
      message: "Bạn gửi đơn hơi nhanh. Vui lòng thử lại sau ít phút.",
    });
    expect(state.submitCalls).toHaveLength(5);
    expect(state.revalidatePaths).toHaveLength(5);
  });

  it("mutation ném lỗi → db_error thân thiện; log chỉ tên lỗi, không lộ secret", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("postgres://user:pass@secret-db.example/app down");
    const { actions, state } = await setupAction({ submitError: secret });
    const result = await actions.submitContributorApplicationAction(IDLE, applicationForm());
    expect(result).toEqual({
      status: "error",
      message: "Chưa thực hiện được thao tác lên máy chủ. Bạn thử lại sau ít phút nhé.",
    });
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] submit action failed (Error)");
    expect(logged).not.toContain("secret-db");
    expect(state.revalidatePaths).toEqual([]);
  });

  it("headers() lỗi vẫn tiếp tục với IP 'unknown' (có log tên lỗi)", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { actions, state } = await setupAction({
      headersError: new TypeError("headers unavailable"),
    });
    const result = await actions.submitContributorApplicationAction(IDLE, applicationForm());
    expect(result.status).toBe("success");
    expect(state.submitCalls).toHaveLength(1);
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] headers unavailable (TypeError)");
  });
});

/* -------------------------------------------------------------------------- */
/* 2. withdrawContributorApplicationAction                                    */
/* -------------------------------------------------------------------------- */

describe("withdrawContributorApplicationAction — rút đơn đang chờ (P3-08)", () => {
  it("khách chưa đăng nhập → forbidden kèm thông báo, không gọi mutation", async () => {
    const { actions, state } = await setupAction({ guest: true });
    expect(await actions.withdrawContributorApplicationAction()).toEqual({
      ok: false,
      error: "forbidden",
      message: "Bạn cần đăng nhập để rút đơn cộng tác.",
    });
    expect(state.withdrawCalls).toEqual([]);
  });

  it("thành công: gọi mutation với actor đã xác thực và revalidate /cong-tac", async () => {
    const { actions, state } = await setupAction({ role: "reader" });
    expect(await actions.withdrawContributorApplicationAction()).toEqual({ ok: true });
    expect(state.withdrawCalls).toEqual([{ id: USER_ID, role: "reader" }]);
    expect(state.revalidatePaths).toEqual([CONTRIBUTOR_PUBLIC_PATH]);
  });

  it("mutation trả not_found → nguyên kết quả, không revalidate", async () => {
    const notFound: ContributorWithdrawResult = {
      ok: false,
      error: "not_found",
      message: "Bạn không còn đơn cộng tác nào đang chờ duyệt để rút.",
    };
    const { actions, state } = await setupAction({ withdrawResult: notFound });
    expect(await actions.withdrawContributorApplicationAction()).toEqual(notFound);
    expect(state.revalidatePaths).toEqual([]);
  });

  it("rate limit: 10 lượt / 10 phút; lượt thứ 11 bị chặn trước mutation", async () => {
    const { actions, state } = await setupAction({ ip: "203.0.113.10" });
    for (let index = 0; index < 10; index += 1) {
      expect((await actions.withdrawContributorApplicationAction()).ok, `lượt ${index + 1}`).toBe(
        true,
      );
    }
    const blocked = await actions.withdrawContributorApplicationAction();
    expect(blocked).toEqual({
      ok: false,
      error: "invalid_input",
      message: "Bạn thao tác hơi nhanh. Vui lòng thử lại sau ít phút.",
    });
    expect(state.withdrawCalls).toHaveLength(10);
    expect(state.revalidatePaths).toHaveLength(10);
  });

  it("mutation ném lỗi → db_error kèm thông báo; log chỉ tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("connection reset postgres://secret-db");
    const { actions, state } = await setupAction({ withdrawError: secret });
    expect(await actions.withdrawContributorApplicationAction()).toEqual({
      ok: false,
      error: "db_error",
      message: "Chưa thực hiện được thao tác lên máy chủ. Bạn thử lại sau ít phút nhé.",
    });
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] withdraw action failed (Error)");
    expect(logged).not.toContain("secret-db");
    expect(state.revalidatePaths).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/* 3. reviewContributorApplicationAction                                      */
/* -------------------------------------------------------------------------- */

describe("reviewContributorApplicationAction — duyệt đơn trong Studio (P3-08)", () => {
  it("requireStudioUser ném redirect/exception thì lan ra ngoài, không bị nuốt", async () => {
    const sentinel = new Error("NEXT_REDIRECT;replace;/dang-nhap");
    const { actions, state } = await setupAction({ studioError: sentinel });
    await expect(
      actions.reviewContributorApplicationAction({
        applicationId: APPLICATION_ID,
        action: "approve",
      }),
    ).rejects.toBe(sentinel);
    expect(state.reviewCalls).toEqual([]);
  });

  it("payload sai (id lạ, reject thiếu lý do, trường quyền lạ) → invalid_input kèm fieldErrors, không gọi mutation", async () => {
    const { actions, state } = await setupAction({ role: "editor" });
    const invalidInputs: unknown[] = [
      null,
      "string",
      [],
      {},
      { applicationId: "app-1", action: "approve" },
      { applicationId: APPLICATION_ID, action: "delete" },
      { applicationId: APPLICATION_ID, action: "reject" },
      { applicationId: APPLICATION_ID, action: "reject", note: " " },
      { applicationId: APPLICATION_ID, action: "approve", role: "admin" },
      { applicationId: APPLICATION_ID, action: "approve", status: "approved" },
      { applicationId: APPLICATION_ID, action: "approve", note: "x".repeat(501) },
    ];
    for (const input of invalidInputs) {
      const result = await actions.reviewContributorApplicationAction(input);
      expect(result.ok, JSON.stringify(input)?.slice(0, 80)).toBe(false);
      if (result.ok) continue;
      expect(result.error).toBe("invalid_input");
      expect(result.message).toMatch(/hợp lệ/);
      expect(result.message).not.toMatch(/Error:|postgres|stack/i);
    }

    const fieldCases: Array<{ input: unknown; field: "applicationId" | "note" }> = [
      { input: { applicationId: "app-1", action: "approve" }, field: "applicationId" },
      { input: { applicationId: APPLICATION_ID, action: "reject" }, field: "note" },
      { input: { applicationId: APPLICATION_ID, action: "approve", note: "x".repeat(501) }, field: "note" },
    ];
    for (const testCase of fieldCases) {
      const result = await actions.reviewContributorApplicationAction(testCase.input);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("invalid_input");
        expect(result.fieldErrors?.[testCase.field], testCase.field).toBeTruthy();
      }
    }
    expect(state.reviewCalls).toEqual([]);
    expect(state.revalidatePaths).toEqual([]);
  });

  it("duyệt thành công có nâng role: revalidate đơn + công khai + tổng quan + thành viên", async () => {
    const { actions, state } = await setupAction({ role: "editor" });
    const result = await actions.reviewContributorApplicationAction({
      applicationId: ` ${APPLICATION_ID} `,
      action: "approve",
      note: "  Cảm ơn bạn đã gửi bài.  ",
    });
    expect(result).toMatchObject({ ok: true, status: "approved", newRole: "contributor" });
    expect(state.reviewCalls).toEqual([
      {
        actor: { id: USER_ID, role: "editor" },
        input: { applicationId: APPLICATION_ID, action: "approve", note: "Cảm ơn bạn đã gửi bài." },
      },
    ]);
    expect(state.revalidatePaths).toEqual([
      STUDIO_APPLICATIONS_PATH,
      CONTRIBUTOR_PUBLIC_PATH,
      "/studio",
      STUDIO_MEMBERS_PATH,
    ]);
  });

  it("duyệt/từ chối không đổi role (newRole null) → không revalidate /studio/thanh-vien", async () => {
    const { actions, state } = await setupAction({
      role: "editor",
      reviewResult: {
        ok: true,
        applicationId: APPLICATION_ID,
        action: "reject",
        status: "rejected",
        applicantId: TARGET_ID,
        applicantName: "Nguyễn An",
        applicantRole: "reader",
        newRole: null,
      },
    });
    const result = await actions.reviewContributorApplicationAction({
      applicationId: APPLICATION_ID,
      action: "reject",
      note: "Thiếu nguồn dẫn.",
    });
    expect(result).toMatchObject({ ok: true, status: "rejected", newRole: null });
    expect(state.revalidatePaths).toEqual([
      STUDIO_APPLICATIONS_PATH,
      CONTRIBUTOR_PUBLIC_PATH,
      "/studio",
    ]);
  });

  it("lỗi nghiệp vụ: bổ sung thông báo từ bảng mã khi mutation không kèm message; giữ message tùy chỉnh", async () => {
    let result = await setupAction({
      role: "editor",
      reviewResult: { ok: false, error: "already_reviewed" },
    });
    expect(
      await result.actions.reviewContributorApplicationAction({
        applicationId: APPLICATION_ID,
        action: "approve",
      }),
    ).toEqual({
      ok: false,
      error: "already_reviewed",
      message: "Đơn cộng tác này đã được xử lý trước đó.",
    });
    expect(result.state.revalidatePaths).toEqual([]);

    result = await setupAction({
      role: "editor",
      reviewResult: {
        ok: false,
        error: "forbidden",
        message: "Bạn không có quyền nâng tài khoản này lên Cộng tác viên.",
      },
    });
    expect(
      await result.actions.reviewContributorApplicationAction({
        applicationId: APPLICATION_ID,
        action: "approve",
      }),
    ).toEqual({
      ok: false,
      error: "forbidden",
      message: "Bạn không có quyền nâng tài khoản này lên Cộng tác viên.",
    });
    expect(result.state.revalidatePaths).toEqual([]);
  });

  it("mutation ném lỗi → db_error thân thiện; log chỉ tên lỗi, không lộ secret", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("transaction failed postgres://secret-db");
    const { actions, state } = await setupAction({ role: "editor", reviewError: secret });
    expect(
      await actions.reviewContributorApplicationAction({
        applicationId: APPLICATION_ID,
        action: "approve",
      }),
    ).toEqual({
      ok: false,
      error: "db_error",
      message: "Chưa thực hiện được thao tác lên máy chủ. Bạn thử lại sau ít phút nhé.",
    });
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] review action failed (Error)");
    expect(logged).not.toContain("secret-db");
    expect(state.revalidatePaths).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/* 4. updateContributionsModeAction                                           */
/* -------------------------------------------------------------------------- */

describe("updateContributionsModeAction — đổi cờ nhận cộng tác (P3-08)", () => {
  it("requireStudioUser ném redirect/exception thì lan ra ngoài", async () => {
    const sentinel = new Error("NEXT_REDIRECT;replace;/dang-nhap");
    const { actions, state } = await setupAction({ studioError: sentinel });
    await expect(actions.updateContributionsModeAction({ mode: "off" })).rejects.toBe(sentinel);
    expect(state.modeCalls).toEqual([]);
  });

  it("input sai (null, mode lạ, trường lạ) → invalid_input kèm fieldErrors, không gọi mutation", async () => {
    const { actions, state } = await setupAction({ role: "admin" });
    for (const input of [null, [], "apply", {}, { mode: "open" }, { mode: "apply", extra: 1 }]) {
      const result = await actions.updateContributionsModeAction(input);
      expect(result.ok, JSON.stringify(input)).toBe(false);
      if (result.ok) continue;
      expect(result.error).toBe("invalid_input");
      expect(result.message).toMatch(/hợp lệ/);
    }
    const wrong = await actions.updateContributionsModeAction({ mode: "open" });
    expect(wrong.ok).toBe(false);
    if (!wrong.ok) expect(wrong.fieldErrors?.mode).toBeTruthy();
    expect(state.modeCalls).toEqual([]);
  });

  it("admin đổi mode thành công: gọi mutation + revalidate /cong-tac, hàng chờ đơn, tổng quan", async () => {
    const { actions, state } = await setupAction({ role: "admin" });
    expect(await actions.updateContributionsModeAction({ mode: "invite_only" })).toEqual({
      ok: true,
      mode: "invite_only",
    });
    expect(state.modeCalls).toEqual([
      { actor: { id: USER_ID, role: "admin" }, mode: "invite_only" },
    ]);
    expect(state.revalidatePaths).toEqual([
      CONTRIBUTOR_PUBLIC_PATH,
      STUDIO_APPLICATIONS_PATH,
      "/studio",
    ]);
  });

  it("lỗi nghiệp vụ giữ message tùy chỉnh hoặc bổ sung từ bảng mã; không revalidate", async () => {
    let result = await setupAction({
      role: "editor",
      modeResult: {
        ok: false,
        error: "forbidden",
        message: "Chỉ quản trị viên mới đổi được chế độ nhận cộng tác.",
      },
    });
    expect(await result.actions.updateContributionsModeAction({ mode: "off" })).toEqual({
      ok: false,
      error: "forbidden",
      message: "Chỉ quản trị viên mới đổi được chế độ nhận cộng tác.",
    });
    expect(result.state.revalidatePaths).toEqual([]);

    result = await setupAction({ role: "admin", modeResult: { ok: false, error: "db_error" } });
    expect(await result.actions.updateContributionsModeAction({ mode: "off" })).toEqual({
      ok: false,
      error: "db_error",
      message: "Chưa thực hiện được thao tác lên máy chủ. Bạn thử lại sau ít phút nhé.",
    });
    expect(result.state.revalidatePaths).toEqual([]);
  });

  it("mutation ném lỗi → db_error; log chỉ tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("db down postgres://secret-db");
    const { actions, state } = await setupAction({ role: "admin", modeError: secret });
    expect(await actions.updateContributionsModeAction({ mode: "off" })).toEqual({
      ok: false,
      error: "db_error",
      message: "Chưa thực hiện được thao tác lên máy chủ. Bạn thử lại sau ít phút nhé.",
    });
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] mode action failed (Error)");
    expect(logged).not.toContain("secret-db");
    expect(state.revalidatePaths).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/* 5. changeStudioMemberRoleAction                                            */
/* -------------------------------------------------------------------------- */

describe("changeStudioMemberRoleAction — đổi vai trò thành viên (P3-08)", () => {
  it("requireStudioUser ném redirect/exception thì lan ra ngoài", async () => {
    const sentinel = new Error("NEXT_REDIRECT;replace;/dang-nhap");
    const { actions, state } = await setupAction({ studioError: sentinel });
    await expect(
      actions.changeStudioMemberRoleAction({ userId: TARGET_ID, role: "contributor" }),
    ).rejects.toBe(sentinel);
    expect(state.roleCalls).toEqual([]);
  });

  it("input sai (userId lạ, role lạ, trường quyền lạ) → invalid_input kèm fieldErrors, không gọi mutation", async () => {
    const { actions, state } = await setupAction({ role: "admin" });
    const invalidInputs: unknown[] = [
      null,
      "x",
      [],
      {},
      { userId: "user-1", role: "contributor" },
      { userId: TARGET_ID, role: "superuser" },
      { userId: TARGET_ID, role: "admin", actorId: USER_ID },
      { userId: TARGET_ID, role: "admin", currentRole: "reader" },
    ];
    for (const input of invalidInputs) {
      const result = await actions.changeStudioMemberRoleAction(input);
      expect(result.ok, JSON.stringify(input)).toBe(false);
      if (result.ok) continue;
      expect(result.error).toBe("invalid_input");
      expect(result.message).toMatch(/hợp lệ/);
      expect(result.message).not.toMatch(/Error:|postgres|stack/i);
    }

    const badId = await actions.changeStudioMemberRoleAction({ userId: "user-1", role: "editor" });
    expect(badId.ok).toBe(false);
    if (!badId.ok) expect(badId.fieldErrors?.userId).toBeTruthy();

    const badRole = await actions.changeStudioMemberRoleAction({
      userId: TARGET_ID,
      role: "superuser",
    });
    expect(badRole.ok).toBe(false);
    if (!badRole.ok) expect(badRole.fieldErrors?.role).toBeTruthy();

    expect(state.roleCalls).toEqual([]);
    expect(state.revalidatePaths).toEqual([]);
  });

  it("thành công: gọi mutation với actor + userId đã trim, revalidate thành viên/đơn/tổng quan", async () => {
    const { actions, state } = await setupAction({ role: "editor" });
    const result = await actions.changeStudioMemberRoleAction({
      userId: ` ${TARGET_ID} `,
      role: "contributor",
    });
    expect(result).toEqual({
      ok: true,
      userId: TARGET_ID,
      role: "contributor",
      previousRole: "reader",
    });
    expect(state.roleCalls).toEqual([
      {
        actor: { id: USER_ID, role: "editor" },
        input: { userId: TARGET_ID, role: "contributor" },
      },
    ]);
    expect(state.revalidatePaths).toEqual([
      STUDIO_MEMBERS_PATH,
      "/studio",
      STUDIO_APPLICATIONS_PATH,
    ]);
  });

  it("lỗi nghiệp vụ: bổ sung message từ bảng mã (last_admin, role_forbidden) hoặc giữ message tùy chỉnh", async () => {
    let result = await setupAction({
      role: "admin",
      roleResult: { ok: false, error: "last_admin" },
    });
    expect(
      await result.actions.changeStudioMemberRoleAction({ userId: TARGET_ID, role: "editor" }),
    ).toEqual({
      ok: false,
      error: "last_admin",
      message: "Không thể hạ quản trị viên cuối cùng của tòa soạn.",
    });
    expect(result.state.revalidatePaths).toEqual([]);

    result = await setupAction({
      role: "admin",
      roleResult: { ok: false, error: "role_forbidden" },
    });
    expect(
      await result.actions.changeStudioMemberRoleAction({ userId: TARGET_ID, role: "editor" }),
    ).toEqual({
      ok: false,
      error: "role_forbidden",
      message: "Bạn không thể tự đổi vai trò của chính mình.",
    });

    result = await setupAction({
      role: "editor",
      roleResult: {
        ok: false,
        error: "forbidden",
        message: "Biên tập viên chỉ được duyệt Độc giả thành Cộng tác viên.",
      },
    });
    expect(
      await result.actions.changeStudioMemberRoleAction({ userId: TARGET_ID, role: "author" }),
    ).toEqual({
      ok: false,
      error: "forbidden",
      message: "Biên tập viên chỉ được duyệt Độc giả thành Cộng tác viên.",
    });
    expect(result.state.revalidatePaths).toEqual([]);
  });

  it("mutation ném lỗi → db_error thân thiện; log chỉ tên lỗi, không lộ secret", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("write conflict postgres://secret-db");
    const { actions, state } = await setupAction({ role: "admin", roleError: secret });
    expect(
      await actions.changeStudioMemberRoleAction({ userId: TARGET_ID, role: "editor" }),
    ).toEqual({
      ok: false,
      error: "db_error",
      message: "Chưa thực hiện được thao tác lên máy chủ. Bạn thử lại sau ít phút nhé.",
    });
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] member role action failed (Error)");
    expect(logged).not.toContain("secret-db");
    expect(state.revalidatePaths).toEqual([]);
  });
});
