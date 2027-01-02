import { afterEach, describe, expect, it, vi } from "vitest";
import { getTableName } from "drizzle-orm";
import type { AuthActor } from "@/features/auth/permissions";
import type { ContributionsMode } from "@/features/contributors/types";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const TARGET_ID = "22222222-2222-4222-8222-222222222222";
const APPLICATION_ID = "33333333-3333-4333-8333-333333333333";

const actor = (role: AuthActor["role"], id = USER_ID): AuthActor => ({ id, role });

const reader = actor("reader", USER_ID);
const editor = actor("editor", "u-ed");
const admin = actor("admin", "u-admin");

/* -------------------------------------------------------------------------- */
/* Fake DB tối giản cho Drizzle query builder                                 */
/* -------------------------------------------------------------------------- */

interface SelectCall {
  table: string;
  fields: string[];
  params: unknown[];
  hasGroupBy: boolean;
  limit: number | null;
  offset: number | null;
}

interface InsertCall {
  table: string;
  values: Record<string, unknown>;
  conflict?: unknown;
}

interface UpdateCall {
  table: string;
  values: Record<string, unknown>;
  params: unknown[];
}

interface FakeDbHandlers {
  select?: (call: SelectCall) => unknown[] | Promise<unknown[]>;
  insert?: (call: InsertCall) => unknown[] | void | Promise<unknown[] | void>;
  update?: (call: UpdateCall) => unknown[] | Promise<unknown[]>;
}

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

function createFakeDb(handlers: FakeDbHandlers) {
  const calls = {
    selects: [] as SelectCall[],
    inserts: [] as InsertCall[],
    updates: [] as UpdateCall[],
    transactions: 0,
  };

  const runSelect = async (call: SelectCall): Promise<unknown[]> => {
    calls.selects.push(call);
    return handlers.select ? await handlers.select(call) : [];
  };

  const makeSelect = (fields: Record<string, unknown>) => {
    const call: SelectCall = {
      table: "",
      fields: Object.keys(fields),
      params: [],
      hasGroupBy: false,
      limit: null,
      offset: null,
    };
    const chain: Record<string, unknown> = {};
    chain.from = (table: unknown) => {
      call.table = getTableName(table as never);
      return chain;
    };
    chain.innerJoin = () => chain;
    chain.leftJoin = () => chain;
    chain.where = (where: unknown) => {
      call.params = collectParams(where);
      return chain;
    };
    chain.groupBy = () => {
      call.hasGroupBy = true;
      return chain;
    };
    chain.orderBy = () => chain;
    chain.limit = (limit: number) => {
      call.limit = limit;
      return chain;
    };
    chain.offset = (offset: number) => {
      call.offset = offset;
      return chain;
    };
    chain.then = (
      onFulfilled: (value: unknown) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => runSelect(call).then(onFulfilled, onRejected);
    return chain;
  };

  const makeInsert = (table: unknown) => ({
    values: (values: Record<string, unknown>) => {
      const call: InsertCall = { table: getTableName(table as never), values };
      const run = async (): Promise<unknown[]> => {
        calls.inserts.push(call);
        const result = handlers.insert ? await handlers.insert(call) : undefined;
        return Array.isArray(result) ? result : [];
      };
      return {
        returning: async () => run(),
        onConflictDoUpdate: async (conflict: unknown) => {
          call.conflict = conflict;
          await run();
        },
        then: (
          onFulfilled: (value: unknown) => unknown,
          onRejected?: (reason: unknown) => unknown,
        ) => run().then(() => undefined).then(onFulfilled, onRejected),
      };
    },
  });

  const makeUpdate = (table: unknown) => ({
    set: (values: Record<string, unknown>) => ({
      where: (where: unknown) => {
        const call: UpdateCall = {
          table: getTableName(table as never),
          values,
          params: collectParams(where),
        };
        const run = async (): Promise<unknown[]> => {
          calls.updates.push(call);
          return handlers.update ? await handlers.update(call) : [];
        };
        return {
          returning: async () => run(),
          then: (
            onFulfilled: (value: unknown) => unknown,
            onRejected?: (reason: unknown) => unknown,
          ) => run().then(onFulfilled, onRejected),
        };
      },
    }),
  });

  const db: Record<string, unknown> = {
    select: makeSelect,
    insert: makeInsert,
    update: makeUpdate,
  };
  db.transaction = async <T>(run: (tx: unknown) => Promise<T>): Promise<T> => {
    calls.transactions += 1;
    return run(db);
  };

  return { db, calls };
}

interface SetupOptions extends FakeDbHandlers {
  mode?: { ok: boolean; mode: ContributionsMode };
  emailConfigured?: boolean;
  lookupEmail?: string | null;
}

async function setup(options: SetupOptions = {}) {
  vi.resetModules();
  const { db, calls } = createFakeDb({
    select: options.select,
    insert: options.insert,
    update: options.update,
  });
  const emailState = {
    received: [] as unknown[],
    decisions: [] as unknown[],
    lookups: [] as string[],
  };
  vi.doMock("@/db", () => ({ getDb: () => db }));
  vi.doMock("@/features/contributors/queries", () => ({
    loadContributionsMode: async () => options.mode ?? { ok: true, mode: "apply" as const },
  }));
  vi.doMock("@/features/contributors/email", () => ({
    isContributorEmailConfigured: () => options.emailConfigured ?? false,
    lookupAuthUserEmail: async (userId: string) => {
      emailState.lookups.push(userId);
      return options.lookupEmail ?? null;
    },
    sendContributorApplicationReceivedEmail: async (input: unknown) => {
      emailState.received.push(input);
      return "sent";
    },
    sendContributorApplicationDecisionEmail: async (input: unknown) => {
      emailState.decisions.push(input);
      return "sent";
    },
  }));
  const mutations = await import("@/features/contributors/mutations");
  return { mutations, calls, emailState };
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/db");
  vi.doUnmock("@/features/contributors/queries");
  vi.doUnmock("@/features/contributors/email");
  vi.restoreAllMocks();
});

/* -------------------------------------------------------------------------- */
/* 1. Gửi đơn công khai                                                       */
/* -------------------------------------------------------------------------- */

const SUBMIT_INPUT = {
  message: "  Mình là Nguyễn An, viết về công nghệ và muốn gửi bài phân tích.  ",
  sampleUrls: ["https://vidu.vn/a"],
  applicantName: "  Nguyễn An  ",
  applicantEmail: "an@example.com",
};
const SUBMIT_MESSAGE = SUBMIT_INPUT.message.trim();

describe("submitContributorApplication — gửi đơn cộng tác (P3-08)", () => {
  it("từ chối vai trò khác reader và message rỗng trước khi chạm DB", async () => {
    for (const role of ["contributor", "author", "editor", "admin"] as const) {
      const { mutations, calls } = await setup();
      expect(
        await mutations.submitContributorApplication(actor(role), SUBMIT_INPUT),
        role,
      ).toEqual({ ok: false, error: "forbidden" });
      expect(calls.selects).toHaveLength(0);
      expect(calls.inserts).toHaveLength(0);
    }

    const { mutations, calls } = await setup();
    expect(
      await mutations.submitContributorApplication(reader, { ...SUBMIT_INPUT, message: "   " }),
    ).toEqual({ ok: false, error: "invalid_input" });
    expect(calls.selects).toHaveLength(0);
  });

  it("mode off / invite_only → mode_closed; đọc mode lỗi → db_error; chưa chạm DB đơn", async () => {
    for (const mode of ["off", "invite_only"] as const) {
      const { mutations, calls } = await setup({ mode: { ok: true, mode } });
      expect(await mutations.submitContributorApplication(reader, SUBMIT_INPUT), mode).toEqual({
        ok: false,
        error: "mode_closed",
      });
      expect(calls.selects).toHaveLength(0);
    }

    const { mutations, calls } = await setup({ mode: { ok: false, mode: "off" } });
    expect(await mutations.submitContributorApplication(reader, SUBMIT_INPUT)).toEqual({
      ok: false,
      error: "db_error",
    });
    expect(calls.selects).toHaveLength(0);
  });

  it("đã có đơn pending → already_pending, không insert/transaction", async () => {
    const { mutations, calls } = await setup({
      select: () => [{ id: APPLICATION_ID }],
    });
    expect(await mutations.submitContributorApplication(reader, SUBMIT_INPUT)).toEqual({
      ok: false,
      error: "already_pending",
    });
    expect(calls.selects).toHaveLength(1);
    expect(calls.selects[0]).toMatchObject({ table: "contributor_applications", limit: 1 });
    expect(calls.selects[0]?.params).toEqual(expect.arrayContaining([USER_ID, "pending"]));
    expect(calls.transactions).toBe(0);
    expect(calls.inserts).toHaveLength(0);
  });

  it("thành công: insert pending + audit application.submit + email received", async () => {
    const { mutations, calls, emailState } = await setup({
      select: () => [],
      insert: (call) => (call.table === "contributor_applications" ? [{ id: APPLICATION_ID }] : []),
    });
    const result = await mutations.submitContributorApplication(reader, SUBMIT_INPUT);
    expect(result).toEqual({ ok: true, applicationId: APPLICATION_ID });
    expect(calls.transactions).toBe(1);

    const appInsert = calls.inserts.find((call) => call.table === "contributor_applications");
    expect(appInsert?.values).toMatchObject({
      userId: USER_ID,
      message: SUBMIT_MESSAGE,
      sampleUrls: ["https://vidu.vn/a"],
      status: "pending",
    });
    expect(appInsert?.values.createdAt).toBeInstanceOf(Date);

    const audit = calls.inserts.find((call) => call.table === "audit_logs");
    expect(audit?.values).toMatchObject({
      actorId: USER_ID,
      action: "application.submit",
      entityType: "contributor_application",
      entityId: APPLICATION_ID,
      meta: { mode: "apply", sampleCount: 1 },
    });

    expect(emailState.received).toEqual([
      {
        applicantName: "Nguyễn An",
        applicantEmail: "an@example.com",
        message: SUBMIT_MESSAGE,
        sampleUrls: ["https://vidu.vn/a"],
      },
    ]);
  });

  it("tên ứng viên trống → email received dùng nhãn 'Bạn đọc'", async () => {
    const { mutations, emailState } = await setup({
      select: () => [],
      insert: (call) => (call.table === "contributor_applications" ? [{ id: APPLICATION_ID }] : []),
    });
    await mutations.submitContributorApplication(reader, {
      ...SUBMIT_INPUT,
      applicantName: "   ",
      applicantEmail: null,
    });
    expect(emailState.received).toEqual([
      {
        applicantName: "Bạn đọc",
        applicantEmail: null,
        message: SUBMIT_MESSAGE,
        sampleUrls: ["https://vidu.vn/a"],
      },
    ]);
  });

  it("unique 23505 (trực tiếp hoặc trong cause) → already_pending, không log lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const direct = Object.assign(new Error("duplicate key value violates unique constraint"), {
      code: "23505",
    });
    let result = await setup({
      select: () => [],
      insert: () => {
        throw direct;
      },
    });
    expect(await result.mutations.submitContributorApplication(reader, SUBMIT_INPUT)).toEqual({
      ok: false,
      error: "already_pending",
    });

    const nested = new Error("query failed", { cause: { code: "23505" } });
    result = await setup({
      select: () => [],
      insert: () => {
        throw nested;
      },
    });
    expect(await result.mutations.submitContributorApplication(reader, SUBMIT_INPUT)).toEqual({
      ok: false,
      error: "already_pending",
    });
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("insert không trả id → db_error; lỗi DB/transaction → db_error; log chỉ tên lỗi, không lộ DSN", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    let result = await setup({ select: () => [], insert: () => [] });
    expect(await result.mutations.submitContributorApplication(reader, SUBMIT_INPUT)).toEqual({
      ok: false,
      error: "db_error",
    });
    expect(result.emailState.received).toEqual([]);

    const secret = new Error("connect ECONNREFUSED postgres://user:pass@secret-db.example/app");
    result = await setup({
      select: () => {
        throw secret;
      },
    });
    expect(await result.mutations.submitContributorApplication(reader, SUBMIT_INPUT)).toEqual({
      ok: false,
      error: "db_error",
    });
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] application submit failed (Error)");
    expect(logged).not.toContain("secret-db");
    expect(logged).not.toContain("postgres://");
    expect(result.emailState.received).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/* 2. Rút đơn đang chờ                                                        */
/* -------------------------------------------------------------------------- */

describe("withdrawContributorApplication — rút đơn đang chờ (P3-08)", () => {
  it("không còn đơn pending → not_found kèm thông báo, không ghi audit", async () => {
    const { mutations, calls } = await setup({ update: () => [] });
    const result = await mutations.withdrawContributorApplication(reader);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("not_found");
      expect(result.message).toContain("không còn đơn cộng tác nào đang chờ duyệt");
    }
    expect(calls.updates).toHaveLength(1);
    expect(calls.updates[0]?.table).toBe("contributor_applications");
    expect(calls.updates[0]?.params).toEqual(expect.arrayContaining([USER_ID, "pending"]));
    expect(calls.inserts).toHaveLength(0);
  });

  it("thành công: set withdrawn + xoá người duyệt/lý do + audit application.withdraw", async () => {
    const { mutations, calls } = await setup({
      update: (call) => (call.table === "contributor_applications" ? [{ id: APPLICATION_ID }] : []),
    });
    expect(await mutations.withdrawContributorApplication(reader)).toEqual({ ok: true });
    expect(calls.updates).toHaveLength(1);
    const update = calls.updates[0];
    expect(update?.values).toMatchObject({
      status: "withdrawn",
      reviewedBy: null,
      reviewNote: null,
    });
    expect(update?.values.reviewedAt).toBeInstanceOf(Date);
    expect(update?.params).toEqual(expect.arrayContaining([USER_ID, "pending"]));

    expect(calls.inserts).toEqual([
      {
        table: "audit_logs",
        values: {
          actorId: USER_ID,
          action: "application.withdraw",
          entityType: "contributor_application",
          entityId: APPLICATION_ID,
          meta: {},
        },
      },
    ]);
  });

  it("lỗi DB → db_error kèm thông báo tiếng Việt; log chỉ tên lỗi, không lộ chi tiết", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("timeout postgres://secret-db/app");
    const { mutations } = await setup({
      update: () => {
        throw secret;
      },
    });
    const result = await mutations.withdrawContributorApplication(reader);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("db_error");
      expect(result.message).toContain("Chưa rút được đơn");
    }
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] application withdraw failed (Error)");
    expect(logged).not.toContain("secret-db");
  });
});

/* -------------------------------------------------------------------------- */
/* 3. Duyệt / từ chối đơn                                                      */
/* -------------------------------------------------------------------------- */

function makeReviewRow(overrides: Record<string, unknown> = {}) {
  return {
    id: APPLICATION_ID,
    userId: TARGET_ID,
    status: "pending",
    applicantName: "Nguyễn An",
    applicantRole: "reader",
    ...overrides,
  };
}

function reviewHandlers(options: {
  rows?: unknown[];
  applicationUpdateRows?: unknown[];
  profileUpdateRows?: unknown[];
} = {}): FakeDbHandlers {
  return {
    select: (call) => {
      if (call.table === "contributor_applications" && call.fields.includes("applicantName")) {
        return options.rows ?? [makeReviewRow()];
      }
      return [];
    },
    update: (call) => {
      if (call.table === "contributor_applications") {
        return options.applicationUpdateRows ?? [{ id: APPLICATION_ID }];
      }
      if (call.table === "profiles") {
        return options.profileUpdateRows ?? [{ id: TARGET_ID }];
      }
      return [];
    },
  };
}

describe("reviewContributorApplication — duyệt / từ chối đơn (P3-08)", () => {
  it("chỉ editor+ được duyệt: author/contributor/reader bị forbidden, không chạm DB", async () => {
    for (const role of ["reader", "contributor", "author"] as const) {
      const { mutations, calls } = await setup({ ...reviewHandlers() });
      expect(
        await mutations.reviewContributorApplication(actor(role), {
          applicationId: APPLICATION_ID,
          action: "approve",
        }),
        role,
      ).toEqual({ ok: false, error: "forbidden" });
      expect(calls.selects).toHaveLength(0);
      expect(calls.transactions).toBe(0);
    }
  });

  it("note quá dài hoặc từ chối thiếu lý do → invalid_input kèm fieldErrors.note, không chạm DB", async () => {
    const { mutations, calls } = await setup(reviewHandlers());

    const tooLong = await mutations.reviewContributorApplication(editor, {
      applicationId: APPLICATION_ID,
      action: "approve",
      note: "x".repeat(501),
    });
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) {
      expect(tooLong.error).toBe("invalid_input");
      expect(tooLong.fieldErrors?.note).toContain("500");
      expect(tooLong.message).toContain("500");
    }

    for (const note of [undefined, "", "  ", "ab"]) {
      const rejected = await mutations.reviewContributorApplication(editor, {
        applicationId: APPLICATION_ID,
        action: "reject",
        ...(note === undefined ? {} : { note }),
      });
      expect(rejected.ok, String(note)).toBe(false);
      if (!rejected.ok) {
        expect(rejected.error).toBe("invalid_input");
        expect(rejected.fieldErrors?.note).toBeTruthy();
      }
    }
    expect(calls.selects).toHaveLength(0);
    expect(calls.transactions).toBe(0);
  });

  it("không tìm thấy đơn hoặc dữ liệu trạng thái/role lạ → not_found", async () => {
    let result = await setup(reviewHandlers({ rows: [] }));
    expect(
      await result.mutations.reviewContributorApplication(editor, {
        applicationId: APPLICATION_ID,
        action: "approve",
      }),
    ).toEqual({ ok: false, error: "not_found" });
    expect(result.calls.transactions).toBe(0);

    result = await setup(reviewHandlers({ rows: [makeReviewRow({ status: "deleted" })] }));
    expect(
      await result.mutations.reviewContributorApplication(editor, {
        applicationId: APPLICATION_ID,
        action: "approve",
      }),
    ).toEqual({ ok: false, error: "not_found" });

    result = await setup(reviewHandlers({ rows: [makeReviewRow({ applicantRole: "superuser" })] }));
    expect(
      await result.mutations.reviewContributorApplication(editor, {
        applicationId: APPLICATION_ID,
        action: "approve",
      }),
    ).toEqual({ ok: false, error: "not_found" });
  });

  it("đơn đã được xử lý → already_reviewed kèm thông báo, không mở transaction", async () => {
    const { mutations, calls } = await setup(
      reviewHandlers({ rows: [makeReviewRow({ status: "approved", reviewNote: "Đã duyệt." })] }),
    );
    const result = await mutations.reviewContributorApplication(editor, {
      applicationId: APPLICATION_ID,
      action: "approve",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("already_reviewed");
      expect(result.message).toContain("đã được xử lý trước đó");
    }
    expect(calls.transactions).toBe(0);
  });

  it("duyệt đơn của reader: nâng contributor + 2 audit + email decision (đã cấu hình + tra được email)", async () => {
    const { mutations, calls, emailState } = await setup({
      ...reviewHandlers(),
      emailConfigured: true,
      lookupEmail: "an@example.com",
    });
    const result = await mutations.reviewContributorApplication(editor, {
      applicationId: APPLICATION_ID,
      action: "approve",
      note: "  Cảm ơn bạn đã gửi bài.  ",
    });
    expect(result).toEqual({
      ok: true,
      applicationId: APPLICATION_ID,
      action: "approve",
      status: "approved",
      applicantId: TARGET_ID,
      applicantName: "Nguyễn An",
      applicantRole: "reader",
      newRole: "contributor",
    });
    expect(calls.transactions).toBe(1);

    const appUpdate = calls.updates.find((call) => call.table === "contributor_applications");
    expect(appUpdate?.values).toMatchObject({
      status: "approved",
      reviewedBy: "u-ed",
      reviewNote: "Cảm ơn bạn đã gửi bài.",
    });
    expect(appUpdate?.values.reviewedAt).toBeInstanceOf(Date);
    expect(appUpdate?.params).toEqual(expect.arrayContaining([APPLICATION_ID, "pending"]));

    const profileUpdate = calls.updates.find((call) => call.table === "profiles");
    expect(profileUpdate?.values).toEqual({ role: "contributor" });
    expect(profileUpdate?.params).toEqual(expect.arrayContaining([TARGET_ID, "reader"]));

    const audits = calls.inserts.filter((call) => call.table === "audit_logs");
    expect(audits).toHaveLength(2);
    expect(audits[0]?.values).toMatchObject({
      actorId: "u-ed",
      action: "application.approve",
      entityType: "contributor_application",
      entityId: APPLICATION_ID,
      meta: {
        applicantId: TARGET_ID,
        applicantRole: "reader",
        previousStatus: "pending",
        nextStatus: "approved",
        newRole: "contributor",
        reviewNote: "Cảm ơn bạn đã gửi bài.",
      },
    });
    expect(audits[1]?.values).toMatchObject({
      actorId: "u-ed",
      action: "member.role_change",
      entityType: "profile",
      entityId: TARGET_ID,
      meta: {
        targetUserId: TARGET_ID,
        fromRole: "reader",
        toRole: "contributor",
        via: "contributor_application",
        applicationId: APPLICATION_ID,
      },
    });

    expect(emailState.lookups).toEqual([TARGET_ID]);
    expect(emailState.decisions).toEqual([
      {
        to: "an@example.com",
        applicantName: "Nguyễn An",
        status: "approved",
        reviewNote: "Cảm ơn bạn đã gửi bài.",
      },
    ]);
  });

  it("duyệt không gửi email khi chưa cấu hình Resend hoặc không tra được email", async () => {
    let result = await setup({
      ...reviewHandlers(),
      emailConfigured: false,
      lookupEmail: "an@example.com",
    });
    expect(
      (
        await result.mutations.reviewContributorApplication(editor, {
          applicationId: APPLICATION_ID,
          action: "approve",
        })
      ).ok,
    ).toBe(true);
    expect(result.emailState.lookups).toEqual([]);
    expect(result.emailState.decisions).toEqual([]);

    result = await setup({ ...reviewHandlers(), emailConfigured: true, lookupEmail: null });
    expect(
      (
        await result.mutations.reviewContributorApplication(editor, {
          applicationId: APPLICATION_ID,
          action: "approve",
        })
      ).ok,
    ).toBe(true);
    expect(result.emailState.lookups).toEqual([TARGET_ID]);
    expect(result.emailState.decisions).toEqual([]);
  });

  it("duyệt đơn không kèm note: reviewNote null, meta không có reviewNote", async () => {
    const { mutations, calls } = await setup(reviewHandlers());
    const result = await mutations.reviewContributorApplication(editor, {
      applicationId: APPLICATION_ID,
      action: "approve",
    });
    expect(result.ok).toBe(true);
    const appUpdate = calls.updates.find((call) => call.table === "contributor_applications");
    expect(appUpdate?.values.reviewNote).toBeNull();
    const approveAudit = calls.inserts.find((call) => call.values.action === "application.approve");
    expect((approveAudit?.values.meta as Record<string, unknown>)?.reviewNote).toBeUndefined();
  });

  it("editor không tự duyệt đơn của chính mình → forbidden kèm lý do, không transaction", async () => {
    const selfEditor = actor("editor", TARGET_ID);
    const { mutations, calls } = await setup(
      reviewHandlers({ rows: [makeReviewRow({ userId: TARGET_ID, applicantRole: "reader" })] }),
    );
    const result = await mutations.reviewContributorApplication(selfEditor, {
      applicationId: APPLICATION_ID,
      action: "approve",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("forbidden");
      expect(result.message).toContain("không có quyền nâng");
    }
    expect(calls.transactions).toBe(0);
    expect(calls.updates).toHaveLength(0);
  });

  it("từ chối đơn: không đổi vai trò, audit application.reject kèm lý do, email decision rejected", async () => {
    const { mutations, calls, emailState } = await setup({
      ...reviewHandlers(),
      emailConfigured: true,
      lookupEmail: "an@example.com",
    });
    const result = await mutations.reviewContributorApplication(editor, {
      applicationId: APPLICATION_ID,
      action: "reject",
      note: "  Thiếu nguồn dẫn cho số liệu.  ",
    });
    expect(result).toEqual({
      ok: true,
      applicationId: APPLICATION_ID,
      action: "reject",
      status: "rejected",
      applicantId: TARGET_ID,
      applicantName: "Nguyễn An",
      applicantRole: "reader",
      newRole: null,
    });
    expect(calls.updates).toHaveLength(1);
    expect(calls.updates[0]?.table).toBe("contributor_applications");
    expect(calls.updates[0]?.values).toMatchObject({
      status: "rejected",
      reviewedBy: "u-ed",
      reviewNote: "Thiếu nguồn dẫn cho số liệu.",
    });

    const audits = calls.inserts.filter((call) => call.table === "audit_logs");
    expect(audits).toHaveLength(1);
    expect(audits[0]?.values).toMatchObject({
      actorId: "u-ed",
      action: "application.reject",
      entityType: "contributor_application",
      entityId: APPLICATION_ID,
      meta: {
        applicantId: TARGET_ID,
        applicantRole: "reader",
        previousStatus: "pending",
        nextStatus: "rejected",
        newRole: null,
        reviewNote: "Thiếu nguồn dẫn cho số liệu.",
      },
    });
    expect(emailState.decisions).toEqual([
      {
        to: "an@example.com",
        applicantName: "Nguyễn An",
        status: "rejected",
        reviewNote: "Thiếu nguồn dẫn cho số liệu.",
      },
    ]);
  });

  it("duyệt ứng viên đã ở vai trò khác reader: giữ nguyên role, newRole null, không update profiles", async () => {
    const { mutations, calls } = await setup(
      reviewHandlers({ rows: [makeReviewRow({ applicantRole: "contributor" })] }),
    );
    const result = await mutations.reviewContributorApplication(editor, {
      applicationId: APPLICATION_ID,
      action: "approve",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.applicantRole).toBe("contributor");
      expect(result.newRole).toBeNull();
    }
    expect(calls.transactions).toBe(1);
    expect(calls.updates.map((call) => call.table)).toEqual(["contributor_applications"]);
    const audits = calls.inserts.filter((call) => call.table === "audit_logs");
    expect(audits).toHaveLength(1);
    expect((audits[0]?.values.meta as Record<string, unknown>)?.newRole).toBeNull();
  });

  it("ứng viên reader nhưng update profile 0 dòng: đơn vẫn duyệt, newRole null, không audit role_change", async () => {
    const { mutations, calls } = await setup(reviewHandlers({ profileUpdateRows: [] }));
    const result = await mutations.reviewContributorApplication(editor, {
      applicationId: APPLICATION_ID,
      action: "approve",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.newRole).toBeNull();
    const audits = calls.inserts.filter((call) => call.table === "audit_logs");
    expect(audits).toHaveLength(1);
    expect(audits[0]?.values.action).toBe("application.approve");
  });

  it("đơn vừa bị người khác xử lý (update application 0 dòng) → already_reviewed, không gửi email", async () => {
    const { mutations, calls, emailState } = await setup({
      ...reviewHandlers({ applicationUpdateRows: [] }),
      emailConfigured: true,
      lookupEmail: "an@example.com",
    });
    const result = await mutations.reviewContributorApplication(editor, {
      applicationId: APPLICATION_ID,
      action: "approve",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("already_reviewed");
      expect(result.message).toContain("vừa được xử lý bởi người khác");
    }
    expect(calls.transactions).toBe(1);
    expect(calls.updates).toHaveLength(1);
    expect(emailState.lookups).toEqual([]);
    expect(emailState.decisions).toEqual([]);
  });

  it("lỗi DB → db_error; log chỉ tên lỗi, không lộ DSN", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("connection terminated postgres://secret-db");
    const { mutations } = await setup({
      select: () => {
        throw secret;
      },
    });
    expect(
      await mutations.reviewContributorApplication(editor, {
        applicationId: APPLICATION_ID,
        action: "reject",
        note: "Thiếu nguồn.",
      }),
    ).toEqual({ ok: false, error: "db_error" });
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] application review failed (Error)");
    expect(logged).not.toContain("secret-db");
  });
});

/* -------------------------------------------------------------------------- */
/* 4. Feature flag contributions.mode                                         */
/* -------------------------------------------------------------------------- */

describe("updateContributionsMode — cờ nhận cộng tác (P3-08)", () => {
  it("chỉ admin: editor/author/contributor/reader bị forbidden, không chạm DB", async () => {
    for (const role of ["reader", "contributor", "author", "editor"] as const) {
      const { mutations, calls } = await setup();
      expect(await mutations.updateContributionsMode(actor(role), "invite_only"), role).toEqual({
        ok: false,
        error: "forbidden",
        message: "Chỉ quản trị viên mới đổi được chế độ nhận cộng tác.",
      });
      expect(calls.selects).toHaveLength(0);
      expect(calls.inserts).toHaveLength(0);
    }
  });

  it("admin đổi mode: upsert site_settings + audit fromMode → toMode", async () => {
    const { mutations, calls } = await setup({
      select: () => [{ contributionsMode: "apply" }],
    });
    const result = await mutations.updateContributionsMode(admin, "invite_only");
    expect(result).toEqual({ ok: true, mode: "invite_only" });
    expect(calls.selects).toHaveLength(1);
    expect(calls.selects[0]).toMatchObject({ table: "site_settings", limit: 1 });
    expect(calls.selects[0]?.params).toEqual(expect.arrayContaining([1]));

    expect(calls.inserts).toHaveLength(2);
    expect(calls.inserts[0]).toMatchObject({
      table: "site_settings",
      values: { id: 1, contributionsMode: "invite_only" },
    });
    expect(calls.inserts[0]?.conflict).toMatchObject({
      set: { contributionsMode: "invite_only" },
    });
    expect(calls.inserts[1]).toMatchObject({
      table: "audit_logs",
      values: {
        actorId: "u-admin",
        action: "site.contributions_mode",
        entityType: "site_settings",
        entityId: "1",
        meta: { fromMode: "apply", toMode: "invite_only" },
      },
    });
  });

  it("chưa có row site_settings → fromMode null; lỗi DB → db_error, log không lộ secret", async () => {
    let result = await setup({ select: () => [] });
    expect(await result.mutations.updateContributionsMode(admin, "off")).toEqual({
      ok: true,
      mode: "off",
    });
    expect(result.calls.inserts[1]?.values.meta).toEqual({ fromMode: null, toMode: "off" });

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("permission denied postgres://secret-db");
    result = await setup({
      select: () => {
        throw secret;
      },
    });
    expect(await result.mutations.updateContributionsMode(admin, "apply")).toEqual({
      ok: false,
      error: "db_error",
    });
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] contributions mode update failed (Error)");
    expect(logged).not.toContain("secret-db");
  });
});

/* -------------------------------------------------------------------------- */
/* 5. Đổi vai trò thành viên                                                  */
/* -------------------------------------------------------------------------- */

const DEFAULT_MEMBER_ROW = {
  id: TARGET_ID,
  role: "reader",
  displayName: "Nguyễn An",
  username: "nguyen_an",
};

function memberHandlers(options: {
  targetRows?: unknown[];
  adminCountRows?: unknown[];
  updateRows?: unknown[];
  targetRow?: Record<string, unknown>;
} = {}): FakeDbHandlers {
  const targetRows = options.targetRows ?? [options.targetRow ?? DEFAULT_MEMBER_ROW];
  return {
    select: (call) => {
      if (call.table === "profiles" && call.fields.includes("displayName")) return targetRows;
      if (call.table === "profiles" && call.fields.includes("total")) {
        return options.adminCountRows ?? [{ total: 2 }];
      }
      return [];
    },
    update: (call) => {
      if (call.table === "profiles") return options.updateRows ?? [{ id: TARGET_ID }];
      return [];
    },
  };
}

describe("changeStudioMemberRole — đổi vai trò thành viên (P3-08)", () => {
  it("role không hợp lệ → invalid_input, không chạm DB", async () => {
    const { mutations, calls } = await setup(memberHandlers());
    expect(
      await mutations.changeStudioMemberRole(admin, {
        userId: TARGET_ID,
        role: "superuser" as never,
      }),
    ).toEqual({ ok: false, error: "invalid_input" });
    expect(calls.selects).toHaveLength(0);
  });

  it("không tìm thấy thành viên → not_found; không gọi transaction", async () => {
    const { mutations, calls } = await setup(memberHandlers({ targetRows: [] }));
    expect(
      await mutations.changeStudioMemberRole(admin, { userId: TARGET_ID, role: "editor" }),
    ).toEqual({ ok: false, error: "not_found" });
    expect(calls.transactions).toBe(0);
  });

  it("tự đổi vai trò của chính mình (kể cả admin) → role_forbidden kèm thông báo", async () => {
    const { mutations, calls } = await setup(
      memberHandlers({ targetRow: { ...DEFAULT_MEMBER_ROW, id: "u-admin", role: "admin" } }),
    );
    const result = await mutations.changeStudioMemberRole(admin, {
      userId: "u-admin",
      role: "editor",
    });
    expect(result).toEqual({
      ok: false,
      error: "role_forbidden",
      message: "Bạn không thể tự đổi vai trò của chính mình.",
    });
    expect(calls.transactions).toBe(0);
  });

  it("đổi sang đúng vai trò hiện tại → no_change kèm tên + nhãn vai trò", async () => {
    const { mutations, calls } = await setup(memberHandlers());
    const result = await mutations.changeStudioMemberRole(admin, {
      userId: TARGET_ID,
      role: "reader",
    });
    expect(result).toEqual({
      ok: false,
      error: "no_change",
      message: "Nguyễn An đang có vai trò Độc giả.",
    });
    expect(calls.transactions).toBe(0);
    expect(calls.updates).toHaveLength(0);
  });

  it("editor chỉ được đổi reader → contributor; đổi sang author/editor bị forbidden", async () => {
    for (const role of ["author", "editor", "admin"] as const) {
      const { mutations, calls } = await setup(memberHandlers());
      const result = await mutations.changeStudioMemberRole(editor, {
        userId: TARGET_ID,
        role,
      });
      expect(result, role).toEqual({
        ok: false,
        error: "forbidden",
        message: "Biên tập viên chỉ được duyệt Độc giả thành Cộng tác viên.",
      });
      expect(calls.transactions, role).toBe(0);
    }

    // Editor không đổi được contributor/author/editor khác kể cả sang contributor.
    const { mutations } = await setup(
      memberHandlers({ targetRow: { ...DEFAULT_MEMBER_ROW, role: "contributor" } }),
    );
    expect(
      await mutations.changeStudioMemberRole(editor, { userId: TARGET_ID, role: "contributor" }),
    ).toMatchObject({ ok: false, error: "no_change" });
    expect(
      await mutations.changeStudioMemberRole(editor, { userId: TARGET_ID, role: "reader" }),
    ).toMatchObject({ ok: false, error: "forbidden" });
  });

  it("editor đổi reader → contributor: update WHERE role cũ + audit member.role_change", async () => {
    const { mutations, calls } = await setup(memberHandlers());
    const result = await mutations.changeStudioMemberRole(editor, {
      userId: TARGET_ID,
      role: "contributor",
    });
    expect(result).toEqual({
      ok: true,
      userId: TARGET_ID,
      role: "contributor",
      previousRole: "reader",
    });
    expect(calls.transactions).toBe(1);
    expect(calls.updates).toHaveLength(1);
    expect(calls.updates[0]).toMatchObject({
      table: "profiles",
      values: { role: "contributor" },
    });
    expect(calls.updates[0]?.params).toEqual(expect.arrayContaining([TARGET_ID, "reader"]));

    const audits = calls.inserts.filter((call) => call.table === "audit_logs");
    expect(audits).toHaveLength(1);
    expect(audits[0]?.values).toMatchObject({
      actorId: "u-ed",
      action: "member.role_change",
      entityType: "profile",
      entityId: TARGET_ID,
      meta: {
        targetUserId: TARGET_ID,
        targetName: "Nguyễn An",
        fromRole: "reader",
        toRole: "contributor",
      },
    });
  });

  it("chặn hạ quản trị viên cuối cùng → last_admin, không transaction/update", async () => {
    const { mutations, calls } = await setup(
      memberHandlers({
        targetRow: { ...DEFAULT_MEMBER_ROW, role: "admin", displayName: "Quản Trị Khác" },
        adminCountRows: [{ total: 1 }],
      }),
    );
    const result = await mutations.changeStudioMemberRole(admin, {
      userId: TARGET_ID,
      role: "editor",
    });
    expect(result).toEqual({
      ok: false,
      error: "last_admin",
      message: "Không thể hạ quản trị viên cuối cùng của tòa soạn.",
    });
    const countSelect = calls.selects.find((call) => call.fields.includes("total"));
    expect(countSelect).toMatchObject({ table: "profiles", hasGroupBy: false });
    expect(countSelect?.params).toEqual(expect.arrayContaining(["admin"]));
    expect(calls.transactions).toBe(0);
    expect(calls.updates).toHaveLength(0);
  });

  it("admin hạ admin khác khi còn ≥ 2 admin → thành công, audit fromRole admin", async () => {
    const { mutations, calls } = await setup(
      memberHandlers({
        targetRow: { ...DEFAULT_MEMBER_ROW, role: "admin", displayName: "Quản Trị Khác" },
        adminCountRows: [{ total: 2 }],
      }),
    );
    const result = await mutations.changeStudioMemberRole(admin, {
      userId: TARGET_ID,
      role: "editor",
    });
    expect(result).toEqual({
      ok: true,
      userId: TARGET_ID,
      role: "editor",
      previousRole: "admin",
    });
    expect(calls.updates[0]?.values).toEqual({ role: "editor" });
    expect(calls.updates[0]?.params).toEqual(expect.arrayContaining([TARGET_ID, "admin"]));
    const audit = calls.inserts.find((call) => call.table === "audit_logs");
    expect(audit?.values.meta).toMatchObject({
      fromRole: "admin",
      toRole: "editor",
      targetName: "Quản Trị Khác",
    });
  });

  it("admin nâng reader → author không cần kiểm đếm admin", async () => {
    const { mutations, calls } = await setup(memberHandlers({ adminCountRows: [{ total: 1 }] }));
    const result = await mutations.changeStudioMemberRole(admin, {
      userId: TARGET_ID,
      role: "author",
    });
    expect(result).toMatchObject({ ok: true, role: "author", previousRole: "reader" });
    expect(calls.selects.some((call) => call.fields.includes("total"))).toBe(false);
  });

  it("thành viên vừa bị người khác đổi (update 0 dòng) → no_change kèm thông báo tải lại", async () => {
    const { mutations, calls } = await setup(memberHandlers({ updateRows: [] }));
    const result = await mutations.changeStudioMemberRole(editor, {
      userId: TARGET_ID,
      role: "contributor",
    });
    expect(result).toEqual({
      ok: false,
      error: "no_change",
      message: "Vai trò của thành viên vừa thay đổi bởi người khác. Bạn tải lại trang nhé.",
    });
    expect(calls.transactions).toBe(1);
    expect(calls.inserts).toHaveLength(0);
  });

  it("lỗi DB → db_error; log chỉ tên lỗi, không lộ DSN", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("connection refused postgres://secret-db/app");
    const { mutations } = await setup({
      select: () => {
        throw secret;
      },
    });
    expect(
      await mutations.changeStudioMemberRole(admin, { userId: TARGET_ID, role: "author" }),
    ).toEqual({ ok: false, error: "db_error" });
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] member role change failed (Error)");
    expect(logged).not.toContain("secret-db");
  });
});
