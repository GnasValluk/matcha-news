import { afterEach, describe, expect, it, vi } from "vitest";
import { getTableName } from "drizzle-orm";
import type { AuthActor } from "@/features/auth/permissions";
import type { UserRole } from "@/features/auth/roles";
import type { AuthenticatedUser } from "@/features/auth/session";
import type { ContributionsMode } from "@/features/contributors/types";
import {
  CONTRIBUTOR_PUBLIC_PATH,
  STUDIO_APPLICATIONS_PATH,
  STUDIO_MEMBERS_PATH,
} from "@/features/contributors/types";
import { formatDateTime, toSiteIsoString } from "@/lib/date";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const TARGET_ID = "22222222-2222-4222-8222-222222222222";
const APPLICATION_ID = "33333333-3333-4333-8333-333333333333";

const CREATED_AT = new Date("2026-12-22T03:14:00.000Z");
const REVIEWED_AT = new Date("2026-12-23T04:00:00.000Z");

const actor = (role: UserRole, id = USER_ID): AuthActor => ({ id, role });

function makeUser(role: UserRole, id = USER_ID): AuthenticatedUser {
  return {
    id,
    email: "an@matchanews.example",
    profile: {
      id,
      role,
      username: "nguyen_an",
      displayName: "Nguyễn An",
      slug: "nguyen-an",
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Fake DB tối giản cho Drizzle select builder                                */
/* -------------------------------------------------------------------------- */

interface SelectCall {
  table: string;
  fields: string[];
  joins: string[];
  params: unknown[];
  groupBy: boolean;
  limit: number | null;
  offset: number | null;
}

interface FakeDbHandlers {
  select?: (call: SelectCall) => unknown[] | Promise<unknown[]>;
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

function tableName(table: unknown): string {
  try {
    return getTableName(table as never);
  } catch {
    return "unknown";
  }
}

function createFakeDb(handlers: FakeDbHandlers) {
  const calls = { selects: [] as SelectCall[] };

  const makeSelect = (fields: Record<string, unknown>) => {
    const call: SelectCall = {
      table: "",
      fields: Object.keys(fields),
      joins: [],
      params: [],
      groupBy: false,
      limit: null,
      offset: null,
    };
    let pending: Promise<unknown[]> | null = null;

    const execute = (): Promise<unknown[]> => {
      if (!pending) {
        pending = Promise.resolve().then(() => {
          calls.selects.push(call);
          return handlers.select ? handlers.select(call) : [];
        });
      }
      return pending;
    };

    const chain: Record<string, unknown> = {};
    chain.from = (table: unknown) => {
      call.table = tableName(table);
      return chain;
    };
    chain.innerJoin = (table: unknown) => {
      call.joins.push(`inner:${tableName(table)}`);
      return chain;
    };
    chain.leftJoin = (table: unknown) => {
      call.joins.push(`left:${tableName(table)}`);
      return chain;
    };
    chain.where = (where: unknown) => {
      call.params = collectParams(where);
      return chain;
    };
    chain.groupBy = () => {
      call.groupBy = true;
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
    ) => execute().then(onFulfilled, onRejected);
    return chain;
  };

  const db = {
    select: makeSelect,
  };
  return { db, calls };
}

async function setup(handlers: FakeDbHandlers = {}) {
  vi.resetModules();
  const { db, calls } = createFakeDb(handlers);
  vi.doMock("@/db", () => ({ getDb: () => db }));
  const queries = await import("@/features/contributors/queries");
  return { queries, calls };
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/db");
  vi.restoreAllMocks();
});

/* -------------------------------------------------------------------------- */
/* 1. Feature flag contributions.mode                                         */
/* -------------------------------------------------------------------------- */

describe("loadContributionsMode — đọc cờ nhận cộng tác theo thời gian thực (P3-08)", () => {
  it("chưa có row site_settings → fallback apply; giá trị lạ cũng chuẩn hoá apply", async () => {
    const empty = await setup({ select: () => [] });
    expect(await empty.queries.loadContributionsMode()).toEqual({ ok: true, mode: "apply" });
    expect(empty.calls.selects[0]).toMatchObject({
      table: "site_settings",
      fields: ["contributionsMode"],
      limit: 1,
    });

    const weird = await setup({ select: () => [{ contributionsMode: "open-sesame" }] });
    expect(await weird.queries.loadContributionsMode()).toEqual({ ok: true, mode: "apply" });
  });

  it("trả đúng off / invite_only / apply đang lưu trong DB", async () => {
    for (const mode of ["off", "invite_only", "apply"] as const) {
      const { queries } = await setup({ select: () => [{ contributionsMode: mode }] });
      expect(await queries.loadContributionsMode(), mode).toEqual({ ok: true, mode });
    }
  });

  it("lỗi DB → fail-closed { ok: false, mode: 'off' }, chỉ log tên lỗi không lộ DSN", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("connect ECONNREFUSED postgres://user:pass@secret-db.example/app");
    const { queries } = await setup({
      select: () => {
        throw secret;
      },
    });

    expect(await queries.loadContributionsMode()).toEqual({ ok: false, mode: "off" });
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] contributions mode unavailable (Error)");
    expect(logged).not.toContain("secret-db");
    expect(logged).not.toContain("postgres://");
  });
});

/* -------------------------------------------------------------------------- */
/* 2. Cổng công khai /cong-tac                                                */
/* -------------------------------------------------------------------------- */

function modeHandler(
  mode: ContributionsMode | string = "apply",
  onAppSelect?: (call: SelectCall) => unknown[],
): FakeDbHandlers {
  return {
    select: (call) => {
      if (call.table === "site_settings") return [{ contributionsMode: mode }];
      if (onAppSelect) return onAppSelect(call);
      return [];
    },
  };
}

describe("getPublicContributorPageData — dữ liệu trang /cong-tac (P3-08)", () => {
  it("khách chưa đăng nhập: không đọc đơn, canApply false, giữ mode hiện tại", async () => {
    const { queries, calls } = await setup(modeHandler("invite_only"));
    const data = await queries.getPublicContributorPageData(null);
    expect(data).toEqual({
      mode: "invite_only",
      modeOk: true,
      isAuthenticated: false,
      viewerName: null,
      viewerRole: null,
      application: null,
      canApply: false,
    });
    expect(calls.selects).toHaveLength(1);
    expect(calls.selects[0]?.table).toBe("site_settings");
  });

  it("vai trò contributor/author/editor/admin: không đọc đơn, canApply false, giữ viewerRole", async () => {
    for (const role of ["contributor", "author", "editor", "admin"] as const) {
      const { queries, calls } = await setup(modeHandler("apply"));
      const data = await queries.getPublicContributorPageData(makeUser(role));
      expect(data, role).toEqual({
        mode: "apply",
        modeOk: true,
        isAuthenticated: true,
        viewerName: "Nguyễn An",
        viewerRole: role,
        application: null,
        canApply: false,
      });
      expect(calls.selects, role).toHaveLength(1);
      expect(calls.selects[0]?.table, role).toBe("site_settings");
    }
  });

  it("reader chưa có đơn, mode apply → canApply true, application null", async () => {
    const { queries, calls } = await setup(modeHandler("apply"));
    const data = await queries.getPublicContributorPageData(makeUser("reader"));
    expect(data).toMatchObject({
      mode: "apply",
      modeOk: true,
      isAuthenticated: true,
      viewerName: "Nguyễn An",
      viewerRole: "reader",
      application: null,
      canApply: true,
    });
    expect(calls.selects).toHaveLength(2);
    expect(calls.selects[1]).toMatchObject({
      table: "contributor_applications",
      limit: 1,
    });
    expect(calls.selects[1]?.params).toEqual(expect.arrayContaining([USER_ID]));
  });

  it("reader có đơn pending → map đầy đủ application, canApply false", async () => {
    const { queries } = await setup(
      modeHandler("apply", () => [
        {
          id: APPLICATION_ID,
          status: "pending",
          createdAt: CREATED_AT,
          reviewedAt: null,
          reviewNote: null,
        },
      ]),
    );
    const data = await queries.getPublicContributorPageData(makeUser("reader"));
    expect(data.application).toEqual({
      id: APPLICATION_ID,
      status: "pending",
      createdAtLabel: formatDateTime(CREATED_AT),
      createdAtIso: toSiteIsoString(CREATED_AT),
      reviewedAtLabel: null,
      reviewedAtIso: null,
      reviewNote: null,
    });
    expect(data.canApply).toBe(false);
  });

  it("reader có đơn rejected/withdrawn: map ngày duyệt + reviewNote đã trim, được nộp lại", async () => {
    for (const status of ["rejected", "withdrawn"] as const) {
      const { queries } = await setup(
        modeHandler("apply", () => [
          {
            id: APPLICATION_ID,
            status,
            createdAt: CREATED_AT,
            reviewedAt: REVIEWED_AT,
            reviewNote: "  Bổ sung nguồn dẫn cho số liệu.  ",
          },
        ]),
      );
      const data = await queries.getPublicContributorPageData(makeUser("reader"));
      expect(data.application, status).toEqual({
        id: APPLICATION_ID,
        status,
        createdAtLabel: formatDateTime(CREATED_AT),
        createdAtIso: toSiteIsoString(CREATED_AT),
        reviewedAtLabel: formatDateTime(REVIEWED_AT),
        reviewedAtIso: toSiteIsoString(REVIEWED_AT),
        reviewNote: "Bổ sung nguồn dẫn cho số liệu.",
      });
      expect(data.canApply, status).toBe(true);
    }
  });

  it("reader đã được duyệt hoặc đang chờ: không được nộp thêm; trạng thái lạ coi như chưa có đơn", async () => {
    const approved = await setup(
      modeHandler("apply", () => [
        {
          id: APPLICATION_ID,
          status: "approved",
          createdAt: CREATED_AT,
          reviewedAt: REVIEWED_AT,
          reviewNote: "   ",
        },
      ]),
    );
    const approvedData = await approved.queries.getPublicContributorPageData(makeUser("reader"));
    expect(approvedData.application?.status).toBe("approved");
    expect(approvedData.application?.reviewNote).toBeNull();
    expect(approvedData.canApply).toBe(false);

    const invalid = await setup(
      modeHandler("apply", () => [
        {
          id: APPLICATION_ID,
          status: "deleted",
          createdAt: CREATED_AT,
          reviewedAt: null,
          reviewNote: null,
        },
      ]),
    );
    const invalidData = await invalid.queries.getPublicContributorPageData(makeUser("reader"));
    expect(invalidData.application).toBeNull();
    expect(invalidData.canApply).toBe(true);
  });

  it("mode off / invite_only: reader không nộp được dù chưa có đơn", async () => {
    for (const mode of ["off", "invite_only"] as const) {
      const { queries } = await setup(modeHandler(mode));
      const data = await queries.getPublicContributorPageData(makeUser("reader"));
      expect(data.mode, mode).toBe(mode);
      expect(data.modeOk, mode).toBe(true);
      expect(data.canApply, mode).toBe(false);
    }
  });

  it("lỗi đọc mode → modeOk false, canApply false, mode fail-closed 'off'", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { queries } = await setup({
      select: (call) => {
        if (call.table === "site_settings") throw new Error("settings down");
        return [];
      },
    });
    const data = await queries.getPublicContributorPageData(makeUser("reader"));
    expect(data).toMatchObject({ mode: "off", modeOk: false, application: null, canApply: false });
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] contributions mode unavailable (Error)");
  });

  it("lỗi đọc đơn của reader → vẫn trả data với application null (form hiện), log tên lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { queries } = await setup({
      select: (call) => {
        if (call.table === "site_settings") return [{ contributionsMode: "apply" }];
        throw new TypeError("application query failed secret-dsn");
      },
    });
    const data = await queries.getPublicContributorPageData(makeUser("reader"));
    expect(data).toMatchObject({
      mode: "apply",
      modeOk: true,
      isAuthenticated: true,
      viewerRole: "reader",
      application: null,
      canApply: true,
    });
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] public application lookup unavailable (TypeError)");
    expect(logged).not.toContain("secret-dsn");
  });
});

/* -------------------------------------------------------------------------- */
/* 3. Studio — hàng chờ đơn cộng tác                                          */
/* -------------------------------------------------------------------------- */

const DEFAULT_APPLICATION_COUNTS = [
  { status: "pending", total: 2 },
  { status: "approved", total: "3" },
  { status: "rejected", total: 1 },
  { status: "withdrawn", total: 1 },
  { status: "bogus", total: 99 },
];

function applicationRawRow(overrides: Record<string, unknown> = {}) {
  return {
    id: APPLICATION_ID,
    userId: TARGET_ID,
    message: "  Mình viết về công nghệ và muốn gửi bài phân tích.  ",
    sampleUrls: [
      "https://vidu.vn/a",
      "javascript:alert(1)",
      "https://vidu.vn/a",
      "http://example.org/b",
    ],
    status: "pending",
    createdAt: CREATED_AT,
    reviewedAt: null,
    reviewNote: "  Ghi chú nội bộ  ",
    applicantName: "Nguyễn An",
    applicantUsername: "nguyen_an",
    applicantRole: "reader",
    reviewerName: null,
    ...overrides,
  };
}

function applicationsHandler(options: {
  mode?: ContributionsMode | string;
  counts?: unknown[];
  total?: number;
  rows?: unknown[];
  onCall?: (call: SelectCall) => void;
} = {}): FakeDbHandlers {
  return {
    select: (call) => {
      options.onCall?.(call);
      if (call.table === "site_settings") {
        return [{ contributionsMode: options.mode ?? "apply" }];
      }
      if (call.table === "contributor_applications") {
        if (call.groupBy) return options.counts ?? DEFAULT_APPLICATION_COUNTS;
        if (call.fields.includes("applicantName")) return options.rows ?? [applicationRawRow()];
        if (call.fields.includes("total")) return [{ total: options.total ?? 25 }];
      }
      return [];
    },
  };
}

describe("listStudioApplications — hàng chờ duyệt đơn trong Studio (P3-08)", () => {
  it("reader/contributor/author bị forbidden, không chạm DB", async () => {
    for (const role of ["reader", "contributor", "author"] as const) {
      const { queries, calls } = await setup(applicationsHandler());
      const data = await queries.listStudioApplications(actor(role), {
        status: "pending",
        q: "",
        page: 1,
      });
      expect(data, role).toMatchObject({
        ok: false,
        forbidden: true,
        items: [],
        filters: { status: "pending", q: "" },
        contributionsMode: "apply",
        modeOk: false,
        canConfigureSite: false,
      });
      expect(data.counts, role).toEqual({
        all: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        withdrawn: 0,
      });
      expect(data.meta.totalItems, role).toBe(0);
      expect(calls.selects, role).toHaveLength(0);
    }
  });

  it("editor: đếm theo tab, lọc status, map đầy đủ item + URL an toàn, phân trang 10", async () => {
    const { queries, calls } = await setup(
      applicationsHandler({
        total: 25,
        rows: [
          applicationRawRow(),
          applicationRawRow({
            id: "44444444-4444-4444-8444-444444444444",
            status: "approved",
            reviewedAt: REVIEWED_AT,
            reviewerName: "Biên Tập Mẫu",
            reviewNote: "   ",
            applicantRole: "contributor",
          }),
          applicationRawRow({ id: "row-bad-status", status: "deleted" }),
          applicationRawRow({ id: "row-bad-role", applicantRole: "superuser" }),
        ],
      }),
    );

    const data = await queries.listStudioApplications(actor("editor", "u-ed"), {
      status: "pending",
      q: "",
      page: 2,
    });

    expect(data).toMatchObject({
      ok: true,
      forbidden: false,
      filters: { status: "pending", q: "" },
      contributionsMode: "apply",
      modeOk: true,
      canConfigureSite: false,
    });
    expect(data.counts).toEqual({ all: 7, pending: 2, approved: 3, rejected: 1, withdrawn: 1 });
    expect(data.meta).toMatchObject({
      page: 2,
      pageSize: 10,
      offset: 10,
      limit: 10,
      totalItems: 25,
      totalPages: 3,
      hasPrevious: true,
      hasNext: true,
    });
    expect(data.items).toHaveLength(2);

    expect(data.items[0]).toEqual({
      id: APPLICATION_ID,
      userId: TARGET_ID,
      applicantName: "Nguyễn An",
      applicantUsername: "nguyen_an",
      applicantRole: "reader",
      message: "  Mình viết về công nghệ và muốn gửi bài phân tích.  ",
      sampleUrls: ["https://vidu.vn/a", "http://example.org/b"],
      status: "pending",
      createdAtLabel: formatDateTime(CREATED_AT),
      createdAtIso: toSiteIsoString(CREATED_AT),
      reviewedAtLabel: null,
      reviewedAtIso: null,
      reviewerName: null,
      reviewNote: "Ghi chú nội bộ",
      canApprove: true,
      canReject: true,
      approveBlockedReason: null,
    });
    expect(data.items[1]).toMatchObject({
      id: "44444444-4444-4444-8444-444444444444",
      applicantRole: "contributor",
      status: "approved",
      reviewedAtLabel: formatDateTime(REVIEWED_AT),
      reviewedAtIso: toSiteIsoString(REVIEWED_AT),
      reviewerName: "Biên Tập Mẫu",
      reviewNote: null,
      canApprove: true,
      canReject: true,
      approveBlockedReason: null,
    });

    const countGroup = calls.selects.find(
      (call) => call.table === "contributor_applications" && call.groupBy,
    );
    expect(countGroup).toBeDefined();
    expect(countGroup?.params).toEqual([]);

    const countFiltered = calls.selects.find(
      (call) =>
        call.table === "contributor_applications" &&
        call.fields.includes("total") &&
        !call.groupBy,
    );
    expect(countFiltered?.params).toContain("pending");

    const rowsCall = calls.selects.find(
      (call) => call.table === "contributor_applications" && call.fields.includes("applicantName"),
    );
    expect(rowsCall).toMatchObject({ limit: 10, offset: 10 });
    expect(rowsCall?.params).toContain("pending");
    expect(rowsCall?.joins.length).toBeGreaterThanOrEqual(2);
  });

  it("admin: canConfigureSite true và mode đọc từ site_settings", async () => {
    const { queries } = await setup(applicationsHandler({ mode: "invite_only" }));
    const data = await queries.listStudioApplications(actor("admin", "u-admin"), {
      status: "all",
      q: "",
      page: 1,
    });
    expect(data).toMatchObject({
      ok: true,
      forbidden: false,
      contributionsMode: "invite_only",
      modeOk: true,
      canConfigureSite: true,
    });
  });

  it("editor xem đơn của chính mình: canApprove false kèm lý do, vẫn từ chối được", async () => {
    const { queries } = await setup(
      applicationsHandler({
        rows: [
          applicationRawRow({
            userId: "u-ed",
            applicantName: "Biên Tập Tự Nộp",
            applicantRole: "reader",
          }),
        ],
      }),
    );
    const data = await queries.listStudioApplications(actor("editor", "u-ed"), {
      status: "pending",
      q: "",
      page: 1,
    });
    expect(data.items[0]).toMatchObject({
      canApprove: false,
      canReject: true,
      approveBlockedReason: "Bạn không có quyền nâng tài khoản này lên Cộng tác viên.",
    });
  });

  it("tìm q không dấu: tách token 'Nguyễn  An' thành %nguyen% + %an%; status=all bỏ lọc status", async () => {
    const { queries, calls } = await setup(applicationsHandler({ total: 1 }));
    const data = await queries.listStudioApplications(actor("editor", "u-ed"), {
      status: "all",
      q: "Nguyễn  An",
      page: 1,
    });
    expect(data.ok).toBe(true);

    const countFiltered = calls.selects.find(
      (call) =>
        call.table === "contributor_applications" &&
        call.fields.includes("total") &&
        !call.groupBy,
    );
    const likeParams = (countFiltered?.params ?? []).filter(
      (value): value is string => typeof value === "string" && value.startsWith("%"),
    );
    expect(likeParams).toEqual(["%nguyen%", "%an%"]);
    expect((countFiltered?.params ?? []).includes("pending")).toBe(false);
    expect((countFiltered?.params ?? []).includes("all")).toBe(false);

    const rowsCall = calls.selects.find(
      (call) => call.table === "contributor_applications" && call.fields.includes("applicantName"),
    );
    const rowLikeParams = (rowsCall?.params ?? []).filter(
      (value): value is string => typeof value === "string" && value.startsWith("%"),
    );
    expect(rowLikeParams).toEqual(["%nguyen%", "%an%"]);
  });

  it("lọc status + q kết hợp: giữ cả điều kiện status lẫn token tìm kiếm", async () => {
    const { queries, calls } = await setup(applicationsHandler({ total: 1 }));
    const data = await queries.listStudioApplications(actor("editor", "u-ed"), {
      status: "rejected",
      q: "Nguyễn  An",
      page: 1,
    });
    expect(data.filters).toEqual({ status: "rejected", q: "Nguyễn  An" });
    expect(data.meta.page).toBe(1);

    const countFiltered = calls.selects.find(
      (call) =>
        call.table === "contributor_applications" &&
        call.fields.includes("total") &&
        !call.groupBy,
    );
    expect(countFiltered?.params).toEqual(
      expect.arrayContaining(["rejected", "%nguyen%", "%an%"]),
    );
  });

  it("lỗi DB → fallback an toàn { ok: false, forbidden: false }, log tên lỗi không lộ DSN", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("connect ECONNREFUSED postgres://user:pass@secret-db.example/app");
    const { queries } = await setup({
      select: (call) => {
        if (call.table === "site_settings") return [{ contributionsMode: "apply" }];
        if (call.groupBy) throw secret;
        return [];
      },
    });

    const data = await queries.listStudioApplications(actor("editor", "u-ed"), {
      status: "pending",
      q: "",
      page: 2,
    });
    expect(data).toMatchObject({
      ok: false,
      forbidden: false,
      items: [],
      filters: { status: "pending", q: "" },
      contributionsMode: "apply",
      modeOk: false,
      canConfigureSite: false,
    });
    expect(data.counts).toEqual({ all: 0, pending: 0, approved: 0, rejected: 0, withdrawn: 0 });
    expect(data.meta).toMatchObject({ page: 1, pageSize: 10, totalItems: 0 });

    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] applications list unavailable (Error)");
    expect(logged).not.toContain("secret-db");
    expect(logged).not.toContain("postgres://");
  });
});

/* -------------------------------------------------------------------------- */
/* 4. Studio — thành viên                                                     */
/* -------------------------------------------------------------------------- */

const DEFAULT_MEMBER_COUNTS = [
  { role: "reader", total: 5 },
  { role: "contributor", total: "2" },
  { role: "author", total: 1 },
  { role: "editor", total: 1 },
  { role: "admin", total: 1 },
  { role: "bogus", total: 9 },
];

function memberRawRow(overrides: Record<string, unknown> = {}) {
  return {
    id: TARGET_ID,
    username: "nguyen_an",
    displayName: "Nguyễn An",
    slug: "nguyen-an",
    role: "reader",
    createdAt: CREATED_AT,
    ...overrides,
  };
}

function membersHandler(options: {
  counts?: unknown[];
  total?: number;
  rows?: unknown[];
} = {}): FakeDbHandlers {
  return {
    select: (call) => {
      if (call.table === "profiles") {
        if (call.groupBy) return options.counts ?? DEFAULT_MEMBER_COUNTS;
        if (call.fields.includes("displayName")) return options.rows ?? [memberRawRow()];
        if (call.fields.includes("total")) return [{ total: options.total ?? 25 }];
      }
      return [];
    },
  };
}

describe("listStudioMembers — đổi vai trò thành viên trong Studio (P3-08)", () => {
  it("reader/contributor/author bị forbidden, không chạm DB", async () => {
    for (const role of ["reader", "contributor", "author"] as const) {
      const { queries, calls } = await setup(membersHandler());
      const data = await queries.listStudioMembers(actor(role), {
        role: null,
        q: "",
        page: 1,
      });
      expect(data, role).toMatchObject({
        ok: false,
        forbidden: true,
        items: [],
        filters: { role: null, q: "" },
        totalMembers: 0,
      });
      expect(data.counts, role).toEqual({
        reader: 0,
        contributor: 0,
        author: 0,
        editor: 0,
        admin: 0,
      });
      expect(data.meta.totalItems, role).toBe(0);
      expect(calls.selects, role).toHaveLength(0);
    }
  });

  it("editor: đếm theo vai trò, lọc role, map item + quyền đổi reader→contributor, phân trang 10", async () => {
    const { queries, calls } = await setup(
      membersHandler({
        total: 25,
        rows: [
          memberRawRow(),
          memberRawRow({
            id: "44444444-4444-4444-8444-444444444444",
            username: "binh_ctv",
            displayName: "Trần Bình",
            slug: "tran-binh",
            role: "contributor",
          }),
          memberRawRow({ id: "row-self", role: "editor", displayName: "Biên Tập" }),
          memberRawRow({ id: "row-bad-role", role: "superuser" }),
        ],
      }),
    );

    const data = await queries.listStudioMembers(actor("editor", "u-ed"), {
      role: "reader",
      q: "",
      page: 2,
    });

    expect(data).toMatchObject({
      ok: true,
      forbidden: false,
      filters: { role: "reader", q: "" },
      totalMembers: 10,
    });
    expect(data.counts).toEqual({
      reader: 5,
      contributor: 2,
      author: 1,
      editor: 1,
      admin: 1,
    });
    expect(data.meta).toMatchObject({
      page: 2,
      pageSize: 10,
      offset: 10,
      limit: 10,
      totalItems: 25,
      totalPages: 3,
    });
    expect(data.items).toHaveLength(3);

    expect(data.items[0]).toEqual({
      id: TARGET_ID,
      username: "nguyen_an",
      displayName: "Nguyễn An",
      slug: "nguyen-an",
      role: "reader",
      roleLabel: "Độc giả",
      createdAtLabel: formatDateTime(CREATED_AT),
      createdAtIso: toSiteIsoString(CREATED_AT),
      isSelf: false,
      canChangeRole: true,
      roleOptions: [{ value: "contributor", label: "Cộng tác viên" }],
      blockedReason: null,
    });
    expect(data.items[1]).toMatchObject({
      id: "44444444-4444-4444-8444-444444444444",
      role: "contributor",
      roleLabel: "Cộng tác viên",
      isSelf: false,
      canChangeRole: false,
      roleOptions: [],
      blockedReason: "Biên tập viên chỉ được duyệt Độc giả thành Cộng tác viên.",
    });
    expect(data.items[2]).toMatchObject({
      id: "row-self",
      role: "editor",
      isSelf: false,
      canChangeRole: false,
      roleOptions: [],
      blockedReason: "Biên tập viên chỉ được duyệt Độc giả thành Cộng tác viên.",
    });

    // Không gọi loadContributionsMode và không select site_settings trong màn thành viên.
    expect(calls.selects.some((call) => call.table === "site_settings")).toBe(false);

    const countFiltered = calls.selects.find(
      (call) => call.table === "profiles" && call.fields.includes("total") && !call.groupBy,
    );
    expect(countFiltered?.params).toContain("reader");

    const rowsCall = calls.selects.find(
      (call) => call.table === "profiles" && call.fields.includes("displayName"),
    );
    expect(rowsCall).toMatchObject({ limit: 10, offset: 10 });
    expect(rowsCall?.params).toContain("reader");
  });

  it("admin: tự xem mình bị khoá tự đổi; người khác có đủ option trừ vai trò hiện tại", async () => {
    const { queries } = await setup(
      membersHandler({
        rows: [
          memberRawRow({
            id: "u-admin",
            username: "admin_goc",
            displayName: "Quản Trị Gốc",
            slug: "quan-tri-goc",
            role: "admin",
          }),
          memberRawRow({
            id: TARGET_ID,
            username: "binh_ctv",
            displayName: "Trần Bình",
            slug: "tran-binh",
            role: "contributor",
          }),
        ],
      }),
    );

    const data = await queries.listStudioMembers(actor("admin", "u-admin"), {
      role: null,
      q: "",
      page: 1,
    });
    expect(data.ok).toBe(true);

    expect(data.items[0]).toMatchObject({
      id: "u-admin",
      role: "admin",
      roleLabel: "Quản trị viên",
      isSelf: true,
      canChangeRole: false,
      roleOptions: [],
      blockedReason: "Bạn không thể tự đổi vai trò của chính mình.",
    });
    expect(data.items[1]).toMatchObject({
      id: TARGET_ID,
      role: "contributor",
      isSelf: false,
      canChangeRole: true,
      blockedReason: null,
    });
    expect(data.items[1]?.roleOptions).toEqual([
      { value: "reader", label: "Độc giả" },
      { value: "author", label: "Tác giả" },
      { value: "editor", label: "Biên tập viên" },
      { value: "admin", label: "Quản trị viên" },
    ]);
  });

  it("editor/admin tìm q không dấu: tách token 'Nguyễn  An' thành %nguyen% + %an%", async () => {
    const { queries, calls } = await setup(membersHandler({ total: 1 }));
    const data = await queries.listStudioMembers(actor("editor", "u-ed"), {
      role: null,
      q: "Nguyễn  An",
      page: 1,
    });
    expect(data.ok).toBe(true);
    expect(data.filters).toEqual({ role: null, q: "Nguyễn  An" });

    const countFiltered = calls.selects.find(
      (call) => call.table === "profiles" && call.fields.includes("total") && !call.groupBy,
    );
    const likeParams = (countFiltered?.params ?? []).filter(
      (value): value is string => typeof value === "string" && value.startsWith("%"),
    );
    expect(likeParams).toEqual(["%nguyen%", "%an%"]);
  });

  it("lỗi DB → fallback { ok: false, forbidden: false }, log tên lỗi không lộ DSN", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error("connection terminated postgres://user:pass@secret-db.example/app");
    const { queries } = await setup({
      select: (call) => {
        if (call.table === "profiles" && call.groupBy) throw secret;
        return [];
      },
    });

    const data = await queries.listStudioMembers(actor("editor", "u-ed"), {
      role: "reader",
      q: "an",
      page: 1,
    });
    expect(data).toMatchObject({
      ok: false,
      forbidden: false,
      items: [],
      filters: { role: "reader", q: "an" },
      totalMembers: 0,
    });
    expect(data.counts).toEqual({
      reader: 0,
      contributor: 0,
      author: 0,
      editor: 0,
      admin: 0,
    });
    expect(data.meta.totalItems).toBe(0);

    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[contributors] members list unavailable (Error)");
    expect(logged).not.toContain("secret-db");
    expect(logged).not.toContain("postgres://");
  });
});

/* -------------------------------------------------------------------------- */
/* Hợp đồng đường dẫn dùng trong test actions/view                            */
/* -------------------------------------------------------------------------- */

describe("hằng đường dẫn cổng cộng tác (P3-08)", () => {
  it("khớp route công khai và 2 route Studio", () => {
    expect(CONTRIBUTOR_PUBLIC_PATH).toBe("/cong-tac");
    expect(STUDIO_APPLICATIONS_PATH).toBe("/studio/don-cong-tac");
    expect(STUDIO_MEMBERS_PATH).toBe("/studio/thanh-vien");
  });
});
