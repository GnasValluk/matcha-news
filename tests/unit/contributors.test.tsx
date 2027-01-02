import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { can, type AuthActor } from "@/features/auth/permissions";
import { USER_ROLES, type UserRole } from "@/features/auth/roles";
import { ROBOTS_INDEX, ROBOTS_NOINDEX_NOFOLLOW } from "@/features/seo/indexability";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { buildPagination } from "@/lib/pagination";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";
import { SITE_FOOTER_GROUPS } from "@/lib/site";
import {
  canAccessStudioSection,
  getAllowedStudioSections,
  requireStudioSection,
} from "@/features/studio/sections";
import {
  APPLICATION_FILTER_LABELS,
  APPLICATION_SAMPLE_URLS_MAX,
  APPLICATION_STATUS_TONES,
  APPLICATION_STATUS_VALUES,
  CONTRIBUTIONS_MODE_VALUES,
  STUDIO_APPLICATIONS_PATH,
  STUDIO_CONTRIBUTOR_MAX_QUERY,
  STUDIO_MEMBERS_PATH,
  type PublicContributorPageData,
  type StudioApplicationItem,
  type StudioApplicationsData,
  type StudioMemberItem,
  type StudioMembersData,
} from "@/features/contributors/types";
import {
  buildStudioApplicationsHref,
  buildStudioMembersHref,
  canApproveApplication,
  canManageMembers,
  canReaderReapply,
  canRejectApplication,
  getAllowedMemberRoleOptions,
  getApproveBlockedReason,
  hasActiveStudioApplicationFilters,
  hasActiveStudioMemberFilters,
  isContributorApplicationStatus,
  isContributionsMode,
  isMemberRoleChangeAllowed,
  normalizeContributionsMode,
  normalizeStoredSampleUrls,
  parseSampleUrlsInput,
  parseStudioApplicationsParams,
  parseStudioMembersParams,
  resolvePublicCanApply,
  safeHttpUrl,
  shouldShowApplicationForm,
} from "@/features/contributors/model";
import {
  parseContributionsModeInput,
  parseContributorApplicationInput,
  parseStudioApplicationReviewInput,
  parseStudioMemberRoleInput,
} from "@/features/contributors/schemas";
import {
  checkContributorRateLimit,
  CONTRIBUTOR_APPLY_RATE_LIMIT_RULE,
  CONTRIBUTOR_WITHDRAW_RATE_LIMIT_RULE,
  hashContributorRateKey,
} from "@/features/contributors/rate-limit";
import {
  buildContributorPageMetadata,
  CONTRIBUTOR_PAGE_DESCRIPTION,
  CONTRIBUTOR_PAGE_TITLE,
} from "@/features/contributors/metadata";
import { ContributorPageView } from "@/features/contributors/contributor-page-view";
import { StudioApplicationsView } from "@/features/contributors/applications-view";
import { StudioMembersView } from "@/features/contributors/members-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, replace: () => {}, push: () => {} }),
}));

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");
const render = (element: React.ReactElement): string => renderToStaticMarkup(element);

const SITE = "https://matchanews.example/";
const TODAY = "2026-12-24T09:00:00+07:00";
const USER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ID = "22222222-2222-4222-8222-222222222222";
const APPLICATION_ID = "33333333-3333-4333-8333-333333333333";
const actor = (role: UserRole, id = USER_ID): AuthActor => ({ id, role });

/* -------------------------------------------------------------------------- */
/* Helpers dữ liệu view                                                       */
/* -------------------------------------------------------------------------- */

function makePublicData(
  overrides: Partial<PublicContributorPageData> = {},
): PublicContributorPageData {
  return {
    mode: "apply",
    modeOk: true,
    isAuthenticated: false,
    viewerName: null,
    viewerRole: null,
    application: null,
    canApply: false,
    ...overrides,
  };
}

function makeApplicationItem(
  overrides: Partial<StudioApplicationItem> = {},
): StudioApplicationItem {
  return {
    id: APPLICATION_ID,
    userId: OTHER_ID,
    applicantName: "Nguyễn An",
    applicantUsername: "nguyen_an",
    applicantRole: "reader",
    message: "Mình viết về công nghệ và muốn gửi bài phân tích sản phẩm AI.",
    sampleUrls: ["https://vidu.vn/bai-viet-mau"],
    status: "pending",
    createdAtLabel: "22/12/2026 10:00",
    createdAtIso: "2026-12-22T10:00:00+07:00",
    reviewedAtLabel: null,
    reviewedAtIso: null,
    reviewerName: null,
    reviewNote: null,
    canApprove: true,
    canReject: true,
    approveBlockedReason: null,
    ...overrides,
  };
}

function makeApplicationsData(
  overrides: Partial<StudioApplicationsData> = {},
): StudioApplicationsData {
  const filters = overrides.filters ?? { status: "pending", q: "" };
  return {
    ok: true,
    forbidden: false,
    items: [],
    meta: buildPagination(0, { page: 1, pageSize: 10 }),
    filters,
    counts: { all: 0, pending: 0, approved: 0, rejected: 0, withdrawn: 0 },
    contributionsMode: "apply",
    modeOk: true,
    canConfigureSite: false,
    ...overrides,
  };
}

function makeMemberItem(overrides: Partial<StudioMemberItem> = {}): StudioMemberItem {
  return {
    id: OTHER_ID,
    username: "nguyen_an",
    displayName: "Nguyễn An",
    slug: "nguyen-an",
    role: "reader",
    roleLabel: "Độc giả",
    createdAtLabel: "20/12/2026 09:00",
    createdAtIso: "2026-12-20T09:00:00+07:00",
    isSelf: false,
    canChangeRole: true,
    roleOptions: [{ value: "contributor", label: "Cộng tác viên" }],
    blockedReason: null,
    ...overrides,
  };
}

function makeMembersData(overrides: Partial<StudioMembersData> = {}): StudioMembersData {
  const counts: Partial<Record<UserRole, number>> = {};
  for (const role of USER_ROLES) counts[role] = 0;
  return {
    ok: true,
    forbidden: false,
    items: [],
    meta: buildPagination(0, { page: 1, pageSize: 10 }),
    filters: { role: null, q: "" },
    counts,
    totalMembers: 0,
    ...overrides,
  };
}

/* -------------------------------------------------------------------------- */
/* 1. Model                                                                   */
/* -------------------------------------------------------------------------- */

describe("Mô hình cổng cộng tác viên — mode, trạng thái, URL state (P3-08)", () => {
  it("nhận diện đủ 3 mode và fail-safe về apply khi dữ liệu lạ/thiếu", () => {
    expect(CONTRIBUTIONS_MODE_VALUES).toEqual(["off", "invite_only", "apply"]);
    for (const mode of CONTRIBUTIONS_MODE_VALUES) {
      expect(isContributionsMode(mode)).toBe(true);
      expect(normalizeContributionsMode(mode)).toBe(mode);
    }
    for (const bad of [null, undefined, "", "APPLY", "open", 1, {}, []]) {
      expect(isContributionsMode(bad)).toBe(false);
      expect(normalizeContributionsMode(bad)).toBe("apply");
    }
  });

  it("trạng thái đơn: 4 giá trị, nhãn lọc đủ, tone badge hợp lệ", () => {
    expect(APPLICATION_STATUS_VALUES).toEqual(["pending", "approved", "rejected", "withdrawn"]);
    expect(Object.keys(APPLICATION_FILTER_LABELS)).toEqual(["all", ...APPLICATION_STATUS_VALUES]);
    for (const status of APPLICATION_STATUS_VALUES) {
      expect(isContributorApplicationStatus(status)).toBe(true);
      expect(["pending", "positive", "attention", "muted"]).toContain(
        APPLICATION_STATUS_TONES[status],
      );
    }
    expect(isContributorApplicationStatus("all")).toBe(false);
    expect(isContributorApplicationStatus("deleted")).toBe(false);
  });

  it("parse URL state đơn cộng tác lenient: mặc định pending, trang 1, cắt q 100 ký tự", () => {
    expect(parseStudioApplicationsParams(null)).toEqual({ status: "pending", q: "", page: 1 });
    expect(parseStudioApplicationsParams({})).toEqual({ status: "pending", q: "", page: 1 });
    expect(
      parseStudioApplicationsParams({
        status: "rejected",
        q: "  nguyễn   an  ",
        page: "3",
      }),
    ).toEqual({ status: "rejected", q: "nguyễn   an", page: 3 });
    expect(parseStudioApplicationsParams({ status: "all" })).toMatchObject({ status: "all" });
    expect(parseStudioApplicationsParams({ status: "bogus" }).status).toBe("pending");
    expect(parseStudioApplicationsParams({ status: "withdrawn" }).status).toBe("withdrawn");
    for (const badPage of ["0", "-2", "abc", "2.5", ""]) {
      expect(parseStudioApplicationsParams({ page: badPage }).page).toBe(1);
    }
    expect(
      parseStudioApplicationsParams({ q: "x".repeat(STUDIO_CONTRIBUTOR_MAX_QUERY + 40) }).q,
    ).toHaveLength(STUDIO_CONTRIBUTOR_MAX_QUERY);
    expect(parseStudioApplicationsParams({ status: ["approved", "pending"] }).status).toBe(
      "approved",
    );
    expect(parseStudioApplicationsParams({ q: ["  tìm  ", "bỏ"] }).q).toBe("tìm");
  });

  it("build href đơn cộng tác: bỏ mặc định, giữ bộ lọc khi phân trang", () => {
    expect(buildStudioApplicationsHref({ status: "pending", q: "" })).toBe(
      STUDIO_APPLICATIONS_PATH,
    );
    expect(buildStudioApplicationsHref({ status: "pending", q: "" }, 1)).toBe(
      STUDIO_APPLICATIONS_PATH,
    );
    expect(buildStudioApplicationsHref({ status: "pending", q: "" }, 2)).toBe(
      `${STUDIO_APPLICATIONS_PATH}?page=2`,
    );
    expect(
      buildStudioApplicationsHref({ status: "approved", q: "  nguyễn an " }, 2),
    ).toBe(`${STUDIO_APPLICATIONS_PATH}?status=approved&q=nguy%E1%BB%85n+an&page=2`);
    expect(
      hasActiveStudioApplicationFilters({ status: "pending", q: "" }),
    ).toBe(false);
    expect(hasActiveStudioApplicationFilters({ status: "all", q: "" })).toBe(true);
    expect(hasActiveStudioApplicationFilters({ status: "pending", q: "trà" })).toBe(true);
  });

  it("parse/build URL state thành viên: role lạ bị bỏ, giữ q + role + page", () => {
    expect(parseStudioMembersParams(null)).toEqual({ role: null, q: "", page: 1 });
    expect(
      parseStudioMembersParams({ role: "contributor", q: "  mai ", page: "2" }),
    ).toEqual({ role: "contributor", q: "mai", page: 2 });
    expect(parseStudioMembersParams({ role: "superuser" }).role).toBeNull();
    expect(parseStudioMembersParams({ role: "all" }).role).toBeNull();
    expect(parseStudioMembersParams({ page: "0" }).page).toBe(1);
    expect(parseStudioMembersParams({ role: ["editor", "admin"] }).role).toBe("editor");
    expect(buildStudioMembersHref({ role: null, q: "" })).toBe(STUDIO_MEMBERS_PATH);
    expect(buildStudioMembersHref({ role: "editor", q: "an" }, 3)).toBe(
      `${STUDIO_MEMBERS_PATH}?role=editor&q=an&page=3`,
    );
    expect(hasActiveStudioMemberFilters({ role: null, q: "" })).toBe(false);
    expect(hasActiveStudioMemberFilters({ role: "reader", q: "" })).toBe(true);
    expect(hasActiveStudioMemberFilters({ role: null, q: "an" })).toBe(true);
  });
});

describe("Liên kết bài mẫu — chỉ chấp nhận http(s), tối đa 5 (P3-08)", () => {
  it("safeHttpUrl chặn scheme nguy hiểm, khoảng trắng, host không có dấu chấm, URL quá dài", () => {
    expect(safeHttpUrl("https://vidu.vn/bai-viet")).toBe("https://vidu.vn/bai-viet");
    expect(safeHttpUrl("  http://example.com/a?b=1  ")).toBe("http://example.com/a?b=1");
    for (const bad of [
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "ftp://example.com/file",
      "file:///etc/passwd",
      "mailto:ai@example.com",
      "https://localhost/abc",
      "https://example.com/a b",
      "https://example.com/\nnext",
      "https://example.com/" + "x".repeat(500),
      "",
      42,
      null,
    ]) {
      expect(safeHttpUrl(bad), String(bad).slice(0, 40)).toBeNull();
    }
  });

  it("parseSampleUrlsInput: mỗi dòng một URL, bỏ dòng trống, dedupe, báo lỗi dòng sai/quá 5", () => {
    expect(parseSampleUrlsInput("")).toEqual({ ok: true, urls: [] });
    expect(
      parseSampleUrlsInput(
        "\n https://vidu.vn/a \r\n\n https://vidu.vn/a \nhttp://example.org/b\n",
      ),
    ).toEqual({ ok: true, urls: ["https://vidu.vn/a", "http://example.org/b"] });

    const invalid = parseSampleUrlsInput("https://vidu.vn/a\njavascript:alert(1)");
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.message).toMatch(/http\(s\) hợp lệ/);
    }

    const six = Array.from({ length: APPLICATION_SAMPLE_URLS_MAX + 1 }, (_, index) => {
      return `https://vidu.vn/bai-${index + 1}`;
    }).join("\n");
    const tooMany = parseSampleUrlsInput(six);
    expect(tooMany.ok).toBe(false);
    if (!tooMany.ok) {
      expect(tooMany.message).toContain(String(APPLICATION_SAMPLE_URLS_MAX));
    }
    // 5 URL là hợp lệ.
    const five = six.split("\n").slice(0, 5).join("\n");
    expect(parseSampleUrlsInput(five).ok).toBe(true);
  });

  it("normalizeStoredSampleUrls lọc lại dữ liệu DB trước khi render", () => {
    expect(normalizeStoredSampleUrls("https://vidu.vn/a")).toEqual([]);
    expect(normalizeStoredSampleUrls(null)).toEqual([]);
    expect(
      normalizeStoredSampleUrls([
        "https://vidu.vn/a",
        "javascript:alert(1)",
        "https://vidu.vn/a",
        "http://example.org/b",
        123,
      ]),
    ).toEqual(["https://vidu.vn/a", "http://example.org/b"]);
    const many = normalizeStoredSampleUrls(
      Array.from({ length: 9 }, (_, index) => `https://vidu.vn/p${index}`),
    );
    expect(many).toHaveLength(APPLICATION_SAMPLE_URLS_MAX);
  });
});

/* -------------------------------------------------------------------------- */
/* 2. Quyền                                                                   */
/* -------------------------------------------------------------------------- */

describe("Quyền duyệt đơn cộng tác & đổi vai trò (P3-08)", () => {
  it("chỉ editor trở lên có application:review; reader/contributor/author không có", () => {
    expect(can(actor("editor"), "application:review")).toBe(true);
    expect(can(actor("admin"), "application:review")).toBe(true);
    expect(can(actor("author"), "application:review")).toBe(false);
    expect(can(actor("contributor"), "application:review")).toBe(false);
    expect(can(actor("reader"), "application:review")).toBe(false);
  });

  it("canApproveApplication: editor duyệt reader khác, không tự duyệt chính mình; role khác reader giữ nguyên", () => {
    const editor = actor("editor", "u-ed");
    expect(
      canApproveApplication(editor, { applicantId: OTHER_ID, applicantRole: "reader" }),
    ).toBe(true);
    expect(
      canApproveApplication(editor, { applicantId: "u-ed", applicantRole: "reader" }),
    ).toBe(false);
    expect(
      canApproveApplication(actor("admin", "u-admin"), {
        applicantId: OTHER_ID,
        applicantRole: "reader",
      }),
    ).toBe(true);
    expect(
      canApproveApplication(actor("admin", "u-admin"), {
        applicantId: "u-admin",
        applicantRole: "reader",
      }),
    ).toBe(false);
    // Ứng viên đã ở vai trò khác reader (dữ liệu cũ/bất thường): editor có quyền duyệt đơn,
    // nhưng không tự nâng role nào khác.
    expect(
      canApproveApplication(editor, { applicantId: OTHER_ID, applicantRole: "contributor" }),
    ).toBe(true);
    for (const role of ["reader", "contributor", "author"] as const) {
      expect(
        getApproveBlockedReason(actor(role), { applicantId: OTHER_ID, applicantRole: "reader" }),
      ).toMatch(/Chỉ biên tập viên trở lên/);
      expect(canApproveApplication(actor(role), { applicantId: OTHER_ID, applicantRole: "reader" })).toBe(false);
    }
    expect(
      getApproveBlockedReason(editor, { applicantId: OTHER_ID, applicantRole: "reader" }),
    ).toBeNull();
    expect(
      getApproveBlockedReason(editor, { applicantId: "u-ed", applicantRole: "reader" }),
    ).toMatch(/không có quyền nâng/);
  });

  it("canRejectApplication chỉ editor+; canManageMembers chỉ editor/admin", () => {
    expect(canRejectApplication(actor("editor"))).toBe(true);
    expect(canRejectApplication(actor("admin"))).toBe(true);
    expect(canRejectApplication(actor("author"))).toBe(false);
    expect(canManageMembers(actor("editor"))).toBe(true);
    expect(canManageMembers(actor("admin"))).toBe(true);
    for (const role of ["reader", "contributor", "author"] as const) {
      expect(canManageMembers(actor(role))).toBe(false);
    }
  });

  it("getAllowedMemberRoleOptions: editor chỉ reader → contributor; admin đổi mọi role trừ mình", () => {
    const editor = actor("editor", "u-ed");
    const readerTarget = { id: OTHER_ID, role: "reader" as const };

    const editorOnReader = getAllowedMemberRoleOptions(editor, readerTarget);
    expect(editorOnReader.blockedReason).toBeNull();
    expect(editorOnReader.options).toEqual([{ value: "contributor", label: "Cộng tác viên" }]);

    const editorOnContributor = getAllowedMemberRoleOptions(editor, {
      id: OTHER_ID,
      role: "contributor",
    });
    expect(editorOnContributor.options).toEqual([]);
    expect(editorOnContributor.blockedReason).toMatch(/Biên tập viên chỉ được duyệt Độc giả/);

    const admin = actor("admin", "u-admin");
    const adminOnReader = getAllowedMemberRoleOptions(admin, readerTarget);
    expect(adminOnReader.blockedReason).toBeNull();
    expect(adminOnReader.options.map((option) => option.value)).toEqual([
      "contributor",
      "author",
      "editor",
      "admin",
    ]);
    expect(adminOnReader.options.every((option) => option.label.length > 2)).toBe(true);

    for (const role of ["reader", "contributor", "author", "editor", "admin"] as const) {
      const self = getAllowedMemberRoleOptions(actor(role, "u-self"), {
        id: "u-self",
        role,
      });
      expect(self.options, role).toEqual([]);
      expect(self.blockedReason, role).toMatch(/không thể tự đổi vai trò/);
    }

    for (const role of ["reader", "contributor", "author"] as const) {
      const result = getAllowedMemberRoleOptions(actor(role, "u-x"), readerTarget);
      expect(result.options, role).toEqual([]);
      expect(result.blockedReason, role).toMatch(/không có quyền đổi vai trò/);
    }
  });

  it("isMemberRoleChangeAllowed chặn tự đổi, đổi cùng vai trò và vượt ma trận", () => {
    const editor = actor("editor", "u-ed");
    expect(isMemberRoleChangeAllowed(editor, { id: OTHER_ID, role: "reader" }, "contributor")).toBe(
      true,
    );
    expect(isMemberRoleChangeAllowed(editor, { id: OTHER_ID, role: "reader" }, "author")).toBe(
      false,
    );
    expect(
      isMemberRoleChangeAllowed(editor, { id: OTHER_ID, role: "contributor" }, "contributor"),
    ).toBe(false);
    expect(isMemberRoleChangeAllowed(editor, { id: "u-ed", role: "reader" }, "contributor")).toBe(
      false,
    );
    const admin = actor("admin", "u-admin");
    expect(isMemberRoleChangeAllowed(admin, { id: OTHER_ID, role: "editor" }, "admin")).toBe(true);
    expect(isMemberRoleChangeAllowed(admin, { id: "u-admin", role: "admin" }, "editor")).toBe(false);
    expect(isMemberRoleChangeAllowed(admin, { id: OTHER_ID, role: "reader" }, "reader")).toBe(false);
    expect(
      isMemberRoleChangeAllowed(actor("author"), { id: OTHER_ID, role: "reader" }, "contributor"),
    ).toBe(false);
  });
});

describe("Trạng thái cổng công khai — reapply, canApply, hiện form (P3-08)", () => {
  it("canReaderReapply: chưa có đơn hoặc bị từ chối/đã rút thì được gửi lại", () => {
    expect(canReaderReapply(null)).toBe(true);
    expect(canReaderReapply({ status: "rejected" })).toBe(true);
    expect(canReaderReapply({ status: "withdrawn" })).toBe(true);
    expect(canReaderReapply({ status: "pending" })).toBe(false);
    expect(canReaderReapply({ status: "approved" })).toBe(false);
  });

  it("resolvePublicCanApply chỉ đúng khi modeOk + apply + reader + chưa đơn chặn", () => {
    const base = {
      mode: "apply" as const,
      modeOk: true,
      viewerRole: "reader" as const,
      application: null,
    };
    expect(resolvePublicCanApply(base)).toBe(true);
    expect(resolvePublicCanApply({ ...base, application: { status: "rejected" } })).toBe(true);
    expect(resolvePublicCanApply({ ...base, application: { status: "withdrawn" } })).toBe(true);
    expect(resolvePublicCanApply({ ...base, application: { status: "pending" } })).toBe(false);
    expect(resolvePublicCanApply({ ...base, application: { status: "approved" } })).toBe(false);
    expect(resolvePublicCanApply({ ...base, mode: "off", modeOk: true })).toBe(false);
    expect(resolvePublicCanApply({ ...base, mode: "invite_only" })).toBe(false);
    expect(resolvePublicCanApply({ ...base, modeOk: false })).toBe(false);
    expect(resolvePublicCanApply({ ...base, viewerRole: null })).toBe(false);
    expect(resolvePublicCanApply({ ...base, viewerRole: "contributor" })).toBe(false);
  });

  it("shouldShowApplicationForm đòi hỏi đăng nhập + reader + mode apply đọc được + canApply", () => {
    const ok = makePublicData({
      isAuthenticated: true,
      viewerRole: "reader",
      canApply: true,
    });
    expect(shouldShowApplicationForm(ok)).toBe(true);
    expect(shouldShowApplicationForm({ ...ok, isAuthenticated: false })).toBe(false);
    expect(shouldShowApplicationForm({ ...ok, viewerRole: "contributor" })).toBe(false);
    expect(shouldShowApplicationForm({ ...ok, viewerRole: null })).toBe(false);
    expect(shouldShowApplicationForm({ ...ok, mode: "off" })).toBe(false);
    expect(shouldShowApplicationForm({ ...ok, mode: "invite_only" })).toBe(false);
    expect(shouldShowApplicationForm({ ...ok, modeOk: false })).toBe(false);
    expect(shouldShowApplicationForm({ ...ok, canApply: false })).toBe(false);
  });
});

/* -------------------------------------------------------------------------- */
/* 3. Schemas                                                                 */
/* -------------------------------------------------------------------------- */

describe("Zod .strict() biên cho đơn cộng tác / duyệt đơn / mode / đổi vai trò (P3-08)", () => {
  const validMessage =
    "Mình là Nguyễn An, viết về công nghệ và muốn gửi bài phân tích sản phẩm AI cho tạp chí.";

  it("parseContributorApplicationInput: hợp lệ, trim, tách URL; từ chối thiếu/ngắn/dài/trường lạ", () => {
    const parsed = parseContributorApplicationInput({
      message: `  ${validMessage}  `,
      sampleUrls: " https://vidu.vn/a \nhttps://vidu.vn/a\nhttps://vidu.vn/b ",
    });
    expect(parsed).toEqual({
      ok: true,
      value: {
        message: validMessage,
        sampleUrls: ["https://vidu.vn/a", "https://vidu.vn/b"],
      },
    });
    expect(parseContributorApplicationInput({ message: validMessage })).toEqual({
      ok: true,
      value: { message: validMessage, sampleUrls: [] },
    });

    for (const input of [null, undefined, "string", [], 42]) {
      const result = parseContributorApplicationInput(input);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.message).toMatch(/chưa hợp lệ/);
    }

    const short = parseContributorApplicationInput({ message: "quá ngắn" });
    expect(short.ok).toBe(false);
    if (!short.ok) expect(short.fieldErrors?.message).toBeTruthy();

    const long = parseContributorApplicationInput({ message: "x".repeat(2001) });
    expect(long.ok).toBe(false);
    if (!long.ok) expect(long.fieldErrors?.message).toContain("2000");

    const extraPrivilege = parseContributorApplicationInput({
      message: validMessage,
      role: "contributor",
      status: "approved",
      userId: OTHER_ID,
    });
    expect(extraPrivilege.ok).toBe(false);

    const badUrl = parseContributorApplicationInput({
      message: validMessage,
      sampleUrls: "javascript:alert(1)",
    });
    expect(badUrl.ok).toBe(false);
    if (!badUrl.ok) expect(badUrl.fieldErrors?.sampleUrls).toBeTruthy();
  });

  it("parseStudioApplicationReviewInput: uuid + action; reject cần lý do ≥ 3; cấm trường lạ", () => {
    expect(
      parseStudioApplicationReviewInput({
        applicationId: ` ${APPLICATION_ID} `,
        action: "approve",
        note: "  Cảm ơn bạn đã gửi bài.  ",
      }),
    ).toEqual({
      ok: true,
      value: {
        applicationId: APPLICATION_ID,
        action: "approve",
        note: "Cảm ơn bạn đã gửi bài.",
      },
    });
    expect(
      parseStudioApplicationReviewInput({ applicationId: APPLICATION_ID, action: "approve" }),
    ).toEqual({ ok: true, value: { applicationId: APPLICATION_ID, action: "approve" } });

    for (const input of [null, "x", [], 5]) {
      expect(parseStudioApplicationReviewInput(input).ok).toBe(false);
    }

    const badId = parseStudioApplicationReviewInput({
      applicationId: "app-1",
      action: "approve",
    });
    expect(badId.ok).toBe(false);
    if (!badId.ok) expect(badId.fieldErrors?.applicationId).toBeTruthy();

    for (const note of [undefined, "", "  ", "ab", " ab "]) {
      const reject = parseStudioApplicationReviewInput({
        applicationId: APPLICATION_ID,
        action: "reject",
        ...(note === undefined ? {} : { note }),
      });
      expect(reject.ok, String(note)).toBe(false);
      if (!reject.ok) expect(reject.fieldErrors?.note).toBeTruthy();
    }

    const tooLong = parseStudioApplicationReviewInput({
      applicationId: APPLICATION_ID,
      action: "approve",
      note: "x".repeat(501),
    });
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.fieldErrors?.note).toContain("500");

    for (const extra of [
      { status: "approved" },
      { role: "contributor" },
      { newRole: "admin" },
      { actorId: OTHER_ID },
    ]) {
      expect(
        parseStudioApplicationReviewInput({
          applicationId: APPLICATION_ID,
          action: "approve",
          ...extra,
        }).ok,
      ).toBe(false);
    }
  });

  it("parseContributionsModeInput chỉ nhận 3 mode, từ chối giá trị lạ/trường lạ", () => {
    for (const mode of CONTRIBUTIONS_MODE_VALUES) {
      expect(parseContributionsModeInput({ mode })).toEqual({ ok: true, value: { mode } });
    }
    for (const input of [null, {}, { mode: "open" }, { mode: "APPLY" }, { mode: "off", extra: 1 }]) {
      const result = parseContributionsModeInput(input);
      expect(result.ok, JSON.stringify(input)).toBe(false);
      if (!result.ok) expect(result.message).toMatch(/hợp lệ/);
    }
    const wrong = parseContributionsModeInput({ mode: "open" });
    if (!wrong.ok) expect(wrong.fieldErrors?.mode).toBeTruthy();
  });

  it("parseStudioMemberRoleInput: uuid + role hợp lệ; cấm role lạ/trường quyền", () => {
    expect(
      parseStudioMemberRoleInput({ userId: ` ${OTHER_ID} `, role: "contributor" }),
    ).toEqual({ ok: true, value: { userId: OTHER_ID, role: "contributor" } });
    for (const role of USER_ROLES) {
      expect(parseStudioMemberRoleInput({ userId: OTHER_ID, role }).ok).toBe(true);
    }
    for (const input of [
      null,
      [],
      {},
      { userId: "user-1", role: "editor" },
      { userId: OTHER_ID, role: "superuser" },
      { userId: OTHER_ID, role: "admin", actorId: OTHER_ID },
      { userId: OTHER_ID, role: "admin", currentRole: "reader" },
    ]) {
      const result = parseStudioMemberRoleInput(input);
      expect(result.ok, JSON.stringify(input)).toBe(false);
      if (!result.ok) expect(result.message).toMatch(/chưa hợp lệ|không hợp lệ/);
    }
  });
});

/* -------------------------------------------------------------------------- */
/* 4. Rate limit + metadata                                                   */
/* -------------------------------------------------------------------------- */

describe("Rate limit cổng cộng tác viên (P3-08)", () => {
  it("khoá băm SHA-256 32 hex, phân biệt scope/user/IP và không chứa dữ liệu thô", () => {
    const key = hashContributorRateKey("apply", "user-1", "203.0.113.7");
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(key).not.toContain("user-1");
    expect(key).not.toContain("203.0.113.7");
    expect(hashContributorRateKey("apply", "user-1", "203.0.113.7")).toBe(key);
    expect(hashContributorRateKey("withdraw", "user-1", "203.0.113.7")).not.toBe(key);
    expect(hashContributorRateKey("apply", "user-2", "203.0.113.7")).not.toBe(key);
    expect(hashContributorRateKey("apply", "user-1", "203.0.113.8")).not.toBe(key);
  });

  it("apply 5 lượt/10 phút, withdraw 10 lượt/10 phút; mở lại sau cửa sổ", () => {
    let clock = 1_000_000;
    const limiter = new SlidingWindowRateLimiter({ now: () => clock });
    const hash = hashContributorRateKey("apply", "user-1", "203.0.113.7");

    for (let index = 0; index < 5; index += 1) {
      const result = checkContributorRateLimit(limiter, "apply", "user-1", "203.0.113.7");
      expect(result.allowed, `lượt ${index + 1}`).toBe(true);
      expect(result.hits).toBe(index + 1);
    }
    const blocked = checkContributorRateLimit(limiter, "apply", "user-1", "203.0.113.7");
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.limit).toBe(CONTRIBUTOR_APPLY_RATE_LIMIT_RULE.limit);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);

    expect(limiter.peek(hash, CONTRIBUTOR_APPLY_RATE_LIMIT_RULE).hits).toBe(5);
    clock += 10 * 60_000 + 1;
    expect(checkContributorRateLimit(limiter, "apply", "user-1", "203.0.113.7").allowed).toBe(true);

    // Scope withdraw dùng hạn mức riêng 10 lượt.
    const withdrawHash = hashContributorRateKey("withdraw", "user-1", "203.0.113.7");
    for (let index = 0; index < 10; index += 1) {
      expect(checkContributorRateLimit(limiter, "withdraw", "user-1", "203.0.113.7").allowed).toBe(
        true,
      );
    }
    expect(checkContributorRateLimit(limiter, "withdraw", "user-1", "203.0.113.7").allowed).toBe(
      false,
    );
    expect(CONTRIBUTOR_WITHDRAW_RATE_LIMIT_RULE.limit).toBe(10);
    expect(limiter.peek(withdrawHash, CONTRIBUTOR_WITHDRAW_RATE_LIMIT_RULE).hits).toBe(10);
  });
});

describe("Metadata /cong-tac (P3-08)", () => {
  it("title, description, canonical self, OG/Twitter 1200×630, robots theo môi trường", () => {
    const indexable = buildContributorPageMetadata({ siteUrl: SITE, siteIndexable: true });
    expect(indexable.title).toBe(`${CONTRIBUTOR_PAGE_TITLE} | Matcha @ News`);
    expect(indexable.description).toBe(CONTRIBUTOR_PAGE_DESCRIPTION);
    expect(CONTRIBUTOR_PAGE_DESCRIPTION.length).toBeGreaterThanOrEqual(120);
    expect(CONTRIBUTOR_PAGE_DESCRIPTION.length).toBeLessThanOrEqual(160);
    expect(indexable.alternates?.canonical).toBe("https://matchanews.example/cong-tac");
    expect(indexable.robots).toBe(ROBOTS_INDEX);
    expect(indexable.openGraph).toMatchObject({
      type: "website",
      locale: "vi_VN",
      siteName: "Matcha @ News",
      url: "https://matchanews.example/cong-tac",
      images: [
        {
          url: BRAND_ASSETS.ogLogo,
          width: BRAND_DIMENSIONS.ogLogo.width,
          height: BRAND_DIMENSIONS.ogLogo.height,
          alt: CONTRIBUTOR_PAGE_TITLE,
        },
      ],
    });
    expect(BRAND_DIMENSIONS.ogLogo.width).toBe(1200);
    expect(BRAND_DIMENSIONS.ogLogo.height).toBe(630);
    expect(indexable.twitter).toMatchObject({
      card: "summary_large_image",
      title: `${CONTRIBUTOR_PAGE_TITLE} | Matcha @ News`,
      images: [{ url: BRAND_ASSETS.ogLogo, alt: CONTRIBUTOR_PAGE_TITLE }],
    });

    const noindex = buildContributorPageMetadata({ siteUrl: SITE, siteIndexable: false });
    expect(noindex.robots).toBe(ROBOTS_NOINDEX_NOFOLLOW);
    expect(noindex.alternates?.canonical).toBe("https://matchanews.example/cong-tac");
  });
});

/* -------------------------------------------------------------------------- */
/* 5. SSR — /cong-tac                                                         */
/* -------------------------------------------------------------------------- */

describe("/cong-tac — ContributorPageView SSR (P3-08)", () => {
  const renderPage = (data: PublicContributorPageData): string =>
    render(<ContributorPageView data={data} siteUrl={SITE} today={TODAY} />);

  it("luôn đúng 1 h1, main#main-content, breadcrumb + quy trình + tiêu chí + newsletter Matchi, không JSON-LD", () => {
    const html = renderPage(makePublicData());
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain("Gửi bài cho Matcha @ News");
    expect(html).toContain('id="main-content"');
    expect(html).toContain("Gửi bài cộng tác");
    expect(html).toContain("Từ đơn cộng tác tới bài lên sóng");
    expect(html).toContain("Tòa soạn tìm gì ở bài cộng tác?");
    expect(html).toContain("Matcha @ News mở cửa cho những cây bút ngoài tòa soạn");
    expect(html).toContain("/nguyen-tac-bien-tap");
    expect(html).toContain("/gioi-thieu");
    expect(html).toContain('href="/ban-tin"');
    expect(html).toContain("matchi-scene-sleep-footer");
    expect(html).not.toContain("application/ld+json");
    expect(html).not.toContain('name="message"');
  });

  it("mode off: thông báo đang tạm đóng, không có form gửi đơn", () => {
    const html = renderPage(makePublicData({ mode: "off" }));
    expect(html).toContain("Cổng cộng tác đang tạm đóng");
    expect(html).toContain("Tạm đóng");
    expect(html).not.toContain('name="message"');
    expect(html).not.toContain("Đăng nhập để gửi đơn cộng tác");
    expect(html).not.toContain("Gửi đơn xin cộng tác");
  });

  it("mode invite_only: thông báo chỉ nhận theo lời mời, không có form/CTA đăng nhập", () => {
    const html = renderPage(makePublicData({ mode: "invite_only" }));
    expect(html).toContain("Hiện chỉ nhận cộng tác viên theo lời mời");
    expect(html).toContain("Chỉ theo lời mời");
    expect(html).not.toContain('name="message"');
    expect(html).not.toContain("Đăng nhập để gửi đơn cộng tác");
  });

  it("modeOk=false (lỗi DB): báo sự cố tạm thời, fail-closed không cho gửi đơn", () => {
    const html = renderPage(makePublicData({ modeOk: false, mode: "off", canApply: false }));
    expect(html).toContain("Chưa tải được cấu hình nhận cộng tác");
    expect(html).toContain('role="status"');
    expect(html).not.toContain('name="message"');
  });

  it("mode apply + khách: CTA đăng nhập/đăng ký kèm next=/cong-tac, không có form", () => {
    const html = renderPage(makePublicData());
    expect(html).toContain("Đăng nhập để gửi đơn cộng tác");
    expect(html).toContain('href="/dang-nhap?next=%2Fcong-tac"');
    expect(html).toContain('href="/dang-ky?next=%2Fcong-tac"');
    expect(html).toContain("Tạo tài khoản Độc giả");
    expect(html).not.toContain('name="message"');
  });

  it("mode apply + reader chưa có đơn: hiện form đầy đủ + honeypot ẩn", () => {
    const html = renderPage(
      makePublicData({
        isAuthenticated: true,
        viewerName: "Nguyễn An",
        viewerRole: "reader",
        canApply: true,
      }),
    );
    expect(html).toContain("Kể cho tòa soạn nghe về bạn");
    expect(html).toContain("Gửi đơn xin cộng tác");
    expect(html).toContain('name="message"');
    expect(html).toContain('name="sampleUrls"');
    expect(html).toContain('name="website"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("Tối thiểu 30, tối đa 2000 ký tự");
    expect(html).toContain("tối đa 5 liên kết");
    expect(html).not.toContain("Đăng nhập để gửi đơn cộng tác");
  });

  it("reader đang chờ duyệt: thẻ trạng thái + nút rút đơn, không hiện lại form", () => {
    const html = renderPage(
      makePublicData({
        isAuthenticated: true,
        viewerName: "Nguyễn An",
        viewerRole: "reader",
        canApply: false,
        application: {
          id: APPLICATION_ID,
          status: "pending",
          createdAtLabel: "22/12/2026 10:00",
          createdAtIso: "2026-12-22T10:00:00+07:00",
          reviewedAtLabel: null,
          reviewedAtIso: null,
          reviewNote: null,
        },
      }),
    );
    expect(html).toContain("Chờ duyệt");
    expect(html).toContain("Đơn cộng tác của bạn");
    expect(html).toContain("Rút đơn đang chờ");
    expect(html).toContain('dateTime="2026-12-22T10:00:00+07:00"');
    // Chỉ một thẻ trạng thái (không lặp ở nhánh non-pending).
    expect((html.match(/Đơn cộng tác của bạn/g) ?? []).length).toBe(1);
    expect(html).not.toContain('name="message"');
  });

  it("reader bị từ chối: hiện lý do phản hồi + form gửi lại", () => {
    const html = renderPage(
      makePublicData({
        isAuthenticated: true,
        viewerName: "Nguyễn An",
        viewerRole: "reader",
        canApply: true,
        application: {
          id: APPLICATION_ID,
          status: "rejected",
          createdAtLabel: "22/12/2026 10:00",
          createdAtIso: "2026-12-22T10:00:00+07:00",
          reviewedAtLabel: "23/12/2026 08:30",
          reviewedAtIso: "2026-12-23T08:30:00+07:00",
          reviewNote: "Bạn bổ sung thêm nguồn dẫn cho bài mẫu nhé.",
        },
      }),
    );
    expect(html).toContain("Từ chối");
    expect(html).toContain("Phản hồi từ biên tập");
    expect(html).toContain("Bạn bổ sung thêm nguồn dẫn cho bài mẫu nhé.");
    expect(html).toContain("Bạn có thể bổ sung thêm bài mẫu");
    expect(html).toContain('name="message"');
    expect(html).toContain("Gửi đơn xin cộng tác");
  });

  it("reader đã rút đơn: hiện thẻ đã rút + cho gửi đơn mới", () => {
    const html = renderPage(
      makePublicData({
        isAuthenticated: true,
        viewerName: "Nguyễn An",
        viewerRole: "reader",
        canApply: true,
        application: {
          id: APPLICATION_ID,
          status: "withdrawn",
          createdAtLabel: "22/12/2026 10:00",
          createdAtIso: "2026-12-22T10:00:00+07:00",
          reviewedAtLabel: "22/12/2026 11:00",
          reviewedAtIso: "2026-12-22T11:00:00+07:00",
          reviewNote: null,
        },
      }),
    );
    expect(html).toContain("Đã rút");
    expect(html).toContain("Bạn đã rút đơn cộng tác trước đó.");
    expect(html).toContain('name="message"');
  });

  it("reader đã duyệt (dữ liệu bất thường chưa đổi role): thẻ đã duyệt, không có form", () => {
    const html = renderPage(
      makePublicData({
        isAuthenticated: true,
        viewerName: "Nguyễn An",
        viewerRole: "reader",
        canApply: false,
        application: {
          id: APPLICATION_ID,
          status: "approved",
          createdAtLabel: "22/12/2026 10:00",
          createdAtIso: "2026-12-22T10:00:00+07:00",
          reviewedAtLabel: "23/12/2026 08:30",
          reviewedAtIso: "2026-12-23T08:30:00+07:00",
          reviewNote: null,
        },
      }),
    );
    expect(html).toContain("Đã duyệt");
    expect(html).toContain("Tài khoản của bạn đã được nâng lên vai trò Cộng tác viên");
    expect(html).not.toContain('name="message"');
  });

  it("contributor/author/editor đã có quyền Studio: hiện vai trò + CTA vào Studio, không form", () => {
    for (const role of ["contributor", "author", "editor", "admin"] as const) {
      const html = renderPage(
        makePublicData({
          isAuthenticated: true,
          viewerName: "Nguyễn An",
          viewerRole: role,
          canApply: false,
        }),
      );
      expect(html, role).toContain("Bạn đã ở vai trò");
      expect(html, role).toContain('href="/studio"');
      expect(html, role).toContain("Vào Studio");
      expect(html, role).not.toContain('name="message"');
    }
  });

  it("reader mode apply chưa thể gửi (canApply=false, chưa có đơn): báo trạng thái, không hiện form", () => {
    const html = renderPage(
      makePublicData({
        isAuthenticated: true,
        viewerName: "Nguyễn An",
        viewerRole: "reader",
        canApply: false,
      }),
    );
    expect(html).toContain("Tài khoản của bạn chưa thể gửi đơn lúc này.");
    expect(html).not.toContain('name="message"');
  });
});

/* -------------------------------------------------------------------------- */
/* 6. SSR — Studio applications & members                                     */
/* -------------------------------------------------------------------------- */

describe("/studio/don-cong-tac — StudioApplicationsView SSR (P3-08)", () => {
  it("forbidden: báo không đủ quyền, không render bảng/empty/chế độ", () => {
    const html = render(
      <StudioApplicationsView
        data={makeApplicationsData({ ok: false, forbidden: true })}
      />,
    );
    expect(html).toContain("Bạn không đủ quyền xem hàng chờ đơn cộng tác");
    expect(html).toContain('href="/studio"');
    expect(html).not.toContain("Chế độ nhận cộng tác");
    expect(html).not.toContain("Không có đơn cộng tác nào đang chờ duyệt");
  });

  it("ok=false (lỗi DB): báo chưa tải được, không hiện empty state giả", () => {
    const html = render(
      <StudioApplicationsView data={makeApplicationsData({ ok: false })} />,
    );
    expect(html).toContain("Chưa tải được danh sách đơn cộng tác");
    expect(html).not.toContain("Không có đơn cộng tác nào đang chờ duyệt");
    expect(html).not.toContain("Chế độ nhận cộng tác");
  });

  it("rỗng mặc định: empty state Matchi theo tab pending, vẫn có tab + bộ lọc + chế độ", () => {
    const html = render(<StudioApplicationsView data={makeApplicationsData()} />);
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain("Đơn cộng tác");
    expect(html).toContain('id="main-content"');
    expect(html).toContain("Không có đơn cộng tác nào đang chờ duyệt");
    expect(html).toContain("matchi-scene-search-empty");
    expect(html).toContain('aria-label="Trạng thái đơn cộng tác"');
    for (const status of ["all", "pending", "approved", "rejected", "withdrawn"]) {
      expect(html).toContain(APPLICATION_FILTER_LABELS[status as keyof typeof APPLICATION_FILTER_LABELS]);
    }
    expect(html).toContain(`action="${STUDIO_APPLICATIONS_PATH}"`);
    expect(html).toContain("Tìm đơn cộng tác");
    expect(html).toContain('href="/cong-tac"');
    // Editor (không phải admin): khối chế độ chỉ đọc.
    expect(html).toContain("Chế độ nhận cộng tác");
    expect(html).toContain("Nhận đơn tự do");
    expect(html).toContain("Chỉ quản trị viên mới đổi được chế độ này.");
    expect(html).not.toContain('name="contributions-mode"');
  });

  it("admin: thấy điều khiển đổi mode 3 lựa chọn, nút lưu bị khoá do đang đúng mode hiện tại", () => {
    const html = render(
      <StudioApplicationsView
        data={makeApplicationsData({
          canConfigureSite: true,
          contributionsMode: "invite_only",
        })}
      />,
    );
    expect(html).toContain("Feature flag · không cần deploy");
    expect(html).toContain("Chế độ nhận cộng tác");
    expect(html).toContain('name="contributions-mode"');
    for (const mode of CONTRIBUTIONS_MODE_VALUES) {
      expect(html).toContain(`id="contributions-mode-${mode}"`);
      expect(html).toContain(`value="${mode}"`);
    }
    expect(html).toContain("Chỉ theo lời mời");
    expect(html).toContain("· đang bật");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Lưu chế độ<\/button>/);
  });

  it("danh sách đơn: 1 h1, bài mẫu chỉ link http(s) an toàn, nút duyệt/từ chối theo quyền server tính", () => {
    const data = makeApplicationsData({
      items: [
        makeApplicationItem({
          id: APPLICATION_ID,
          sampleUrls: ["https://vidu.vn/a", "http://example.org/b"],
        }),
      ],
      meta: buildPagination(1, { page: 1, pageSize: 10 }),
      counts: { all: 1, pending: 1, approved: 0, rejected: 0, withdrawn: 0 },
    });
    const html = render(<StudioApplicationsView data={data} />);
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain("Nguyễn An");
    expect(html).toContain("@nguyen_an");
    expect(html).toContain("Vai trò hiện tại:");
    expect(html).toContain("Độc giả");
    expect(html).toContain("Mình viết về công nghệ");
    expect(html).toContain('href="https://vidu.vn/a"');
    expect(html).toContain('rel="noopener noreferrer nofollow ugc"');
    expect(html).toContain("Duyệt đơn");
    expect(html).toContain("Từ chối");
    expect(html).toContain("Hiển thị 1–1 trên tổng 1 đơn cộng tác.");
    expect(html).not.toContain("Không có đơn cộng tác nào đang chờ duyệt");
    // Chưa mở panel xác nhận thì chưa có nút xác nhận.
    expect(html).not.toContain("Xác nhận duyệt");
  });

  it("editor không duyệt được đơn của chính mình/không đủ quyền: nút duyệt disabled + lý do, vẫn từ chối được", () => {
    const html = render(
      <StudioApplicationsView
        data={makeApplicationsData({
          items: [
            makeApplicationItem({
              canApprove: false,
              canReject: true,
              approveBlockedReason: "Bạn không có quyền nâng tài khoản này lên Cộng tác viên.",
            }),
          ],
          meta: buildPagination(1, { page: 1, pageSize: 10 }),
        })}
      />,
    );
    expect(html).toContain("Bạn không có quyền nâng tài khoản này lên Cộng tác viên.");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Duyệt đơn<\/button>/);
    expect(html).toContain("Từ chối");
    expect(html).not.toContain("Ứng viên không đính kèm liên kết bài mẫu.");
  });

  it("đơn đã xử lý: hiện người duyệt, thời gian, ghi chú phản hồi; không còn nút duyệt/từ chối", () => {
    const html = render(
      <StudioApplicationsView
        data={makeApplicationsData({
          filters: { status: "rejected", q: "" },
          items: [
            makeApplicationItem({
              status: "rejected",
              sampleUrls: [],
              reviewerName: "Trần Biên Tập",
              reviewedAtLabel: "23/12/2026 08:30",
              reviewedAtIso: "2026-12-23T08:30:00+07:00",
              reviewNote: "  Thiếu nguồn dẫn, bạn bổ sung nhé.  ",
              canApprove: false,
              canReject: false,
              approveBlockedReason: null,
            }),
          ],
          meta: buildPagination(1, { page: 1, pageSize: 10 }),
          counts: { all: 3, pending: 1, approved: 1, rejected: 1, withdrawn: 0 },
        })}
      />,
    );
    expect(html).toContain("Ứng viên không đính kèm liên kết bài mẫu.");
    expect(html).toContain("Xử lý bởi");
    expect(html).toContain("Trần Biên Tập");
    expect(html).toContain("Thiếu nguồn dẫn, bạn bổ sung nhé.");
    expect(html).toContain('dateTime="2026-12-23T08:30:00+07:00"');
    expect(html).toContain('data-status="rejected"');
    expect(html).toContain('data-tone="attention"');
    // Đơn đã xử lý không render cụm nút duyệt/từ chối.
    expect(html).not.toContain('class="studio-contributor-actions"');
    expect(html).not.toContain(">Duyệt đơn<");
    expect(html).toContain("Đang áp dụng bộ lọc");
    expect(html).toContain('type="hidden" name="status" value="rejected"');
  });

  it("bộ lọc q + phân trang: giữ status/q trên link tab & trang; empty có từ khoá", () => {
    const data = makeApplicationsData({
      filters: { status: "approved", q: "nguyễn" },
      counts: { all: 12, pending: 3, approved: 7, rejected: 2, withdrawn: 0 },
      items: [makeApplicationItem({ id: "app-11", status: "approved" })],
      meta: buildPagination(25, { page: 2, pageSize: 10 }),
    });
    const html = render(<StudioApplicationsView data={data} />);
    expect(html).toContain("Hiển thị 11–20 trên tổng 25 đơn cộng tác.");
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("Đang áp dụng bộ lọc");
    expect(html).toContain("Xoá bộ lọc");
    expect(html).toContain(
      'href="/studio/don-cong-tac?status=approved&amp;q=nguy%E1%BB%85n&amp;page=3"',
    );
    expect(html).toContain(
      'href="/studio/don-cong-tac?status=approved&amp;q=nguy%E1%BB%85n"',
    );

    const emptyWithQuery = render(
      <StudioApplicationsView
        data={makeApplicationsData({ filters: { status: "all", q: "khong-co" } })}
      />,
    );
    expect(emptyWithQuery).toContain("Không có đơn nào khớp từ khoá");
    expect(emptyWithQuery).toContain("Xoá từ khoá");
    expect(emptyWithQuery).toContain('href="/studio/don-cong-tac?status=all"');
  });
});

describe("/studio/thanh-vien — StudioMembersView SSR (P3-08)", () => {
  it("forbidden / lỗi DB: thông báo rõ, không render danh sách giả", () => {
    const forbidden = render(
      <StudioMembersView data={makeMembersData({ ok: false, forbidden: true })} />,
    );
    expect(forbidden).toContain("Bạn không đủ quyền quản lý thành viên");
    expect(forbidden).not.toContain("Chưa có thành viên nào ở vai trò này");

    const failed = render(<StudioMembersView data={makeMembersData({ ok: false })} />);
    expect(failed).toContain("Chưa tải được danh sách thành viên");
    expect(failed).not.toContain("Chưa có thành viên nào ở vai trò này");
  });

  it("rỗng: empty state + tab đủ 5 vai trò + tổng thành viên", () => {
    const html = render(<StudioMembersView data={makeMembersData()} />);
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain("Thành viên");
    expect(html).toContain('id="main-content"');
    expect(html).toContain("Chưa có thành viên nào ở vai trò này");
    expect(html).toContain("matchi-scene-search-empty");
    expect(html).toContain('aria-label="Lọc thành viên theo vai trò"');
    expect(html).toContain("Tất cả");
    for (const role of USER_ROLES) {
      expect(html).toContain(`href="${STUDIO_MEMBERS_PATH}?role=${role}"`);
    }
    expect(html).toContain(`action="${STUDIO_MEMBERS_PATH}"`);
    expect(html).toContain("Tìm thành viên");
  });

  it("admin: thấy đủ quyền đổi vai trò, dòng bản thân bị khoá kèm lý do", () => {
    const data = makeMembersData({
      filters: { role: null, q: "" },
      totalMembers: 2,
      counts: { reader: 1, contributor: 0, author: 0, editor: 0, admin: 1 },
      items: [
        makeMemberItem({
          id: OTHER_ID,
          role: "reader",
          roleLabel: "Độc giả",
          canChangeRole: true,
          roleOptions: [
            { value: "contributor", label: "Cộng tác viên" },
            { value: "author", label: "Tác giả" },
            { value: "editor", label: "Biên tập viên" },
            { value: "admin", label: "Quản trị viên" },
          ],
          blockedReason: null,
        }),
        makeMemberItem({
          id: USER_ID,
          username: "quan_tri",
          displayName: "Quản Trị",
          slug: "quan-tri",
          role: "admin",
          roleLabel: "Quản trị viên",
          isSelf: true,
          canChangeRole: false,
          roleOptions: [],
          blockedReason: "Bạn không thể tự đổi vai trò của chính mình.",
        }),
      ],
      meta: buildPagination(2, { page: 1, pageSize: 10 }),
    });
    const html = render(<StudioMembersView data={data} />);
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain("Nguyễn An");
    expect(html).toContain("@nguyen_an");
    expect(html).toContain("Bạn không thể tự đổi vai trò của chính mình.");
    expect(html).toContain("Quản Trị");
    expect(html).toContain("· Bạn");
    expect(html).toContain('data-role="admin"');
    expect(html).toContain('data-tone="attention"');
    expect(html).toContain('class="studio-member-control__select"');
    expect(html).toContain("Đổi vai trò");
    expect(html).toContain("Quản trị viên");
    // Chưa bấm "Đổi vai trò" thì chưa render bước xác nhận.
    expect(html).not.toContain("Xác nhận đổi");
    expect(html).toContain("Hiển thị 1–2 trên tổng 2 thành viên.");
  });

  it("editor: chỉ reader khác mới có lựa chọn Cộng tác viên; contributor/editor khác bị khoá kèm lý do", () => {
    const data = makeMembersData({
      filters: { role: "contributor", q: "mai" },
      totalMembers: 5,
      counts: { reader: 1, contributor: 2, author: 1, editor: 1, admin: 0 },
      items: [
        makeMemberItem({
          id: OTHER_ID,
          role: "contributor",
          roleLabel: "Cộng tác viên",
          canChangeRole: false,
          roleOptions: [],
          blockedReason: "Biên tập viên chỉ được duyệt Độc giả thành Cộng tác viên.",
        }),
      ],
      meta: buildPagination(1, { page: 1, pageSize: 10 }),
    });
    const html = render(<StudioMembersView data={data} />);
    expect(html).toContain("Biên tập viên chỉ được duyệt Độc giả thành Cộng tác viên.");
    expect(html).not.toContain('class="studio-member-control__select"');
    expect(html).toContain("Đang áp dụng bộ lọc");
    expect(html).toContain('type="hidden" name="role" value="contributor"');
    expect(html).toContain("Hiển thị 1–1 trên tổng 1 thành viên.");
  });

  it("rỗng có từ khoá: thông báo khớp từ khoá + xoá từ khoá; phân trang giữ role/q", () => {
    const emptyWithQuery = render(
      <StudioMembersView
        data={makeMembersData({ filters: { role: "editor", q: "khong-co" } })}
      />,
    );
    expect(emptyWithQuery).toContain("Không có thành viên nào khớp từ khoá");
    expect(emptyWithQuery).toContain('href="/studio/thanh-vien?role=editor"');

    const paged = render(
      <StudioMembersView
        data={makeMembersData({
          filters: { role: "reader", q: "an" },
          totalMembers: 25,
          counts: { reader: 21, contributor: 4, author: 0, editor: 0, admin: 0 },
          items: [makeMemberItem()],
          meta: buildPagination(25, { page: 2, pageSize: 10 }),
        })}
      />,
    );
    expect(paged).toContain("Hiển thị 11–20 trên tổng 25 thành viên.");
    expect(paged).toContain(
      'href="/studio/thanh-vien?role=reader&amp;q=an&amp;page=3"',
    );
    expect(paged).toContain('href="/studio/thanh-vien?role=reader&amp;q=an"');
  });
});

/* -------------------------------------------------------------------------- */
/* 7. Phân quyền contributor + hợp đồng file                                  */
/* -------------------------------------------------------------------------- */

describe("Phân quyền cộng tác viên & hợp đồng P3-08", () => {
  it("contributor không publish/sửa bài người khác, không vào cockpit biên tập", () => {
    const contributor = actor("contributor", "u-ctv");
    const editor = actor("editor", "u-ed");

    // Không tự publish/schedule/yêu cầu sửa.
    expect(can(contributor, "post:publish", { ownerId: "u-ctv", status: "in_review" })).toBe(false);
    expect(can(contributor, "post:publish", { ownerId: "u-ctv", status: "draft" })).toBe(false);
    expect(can(contributor, "post:edit_any")).toBe(false);
    expect(can(contributor, "application:review")).toBe(false);
    expect(can(contributor, "role:change", { targetUserId: OTHER_ID, targetRole: "contributor", targetCurrentRole: "reader" })).toBe(false);
    expect(can(contributor, "site:configure")).toBe(false);

    // Sửa bài mình khi còn ở trạng thái được sửa; không sửa bài người khác.
    expect(
      can(contributor, "post:edit", { ownerId: "u-ctv", status: "draft" }),
    ).toBe(true);
    expect(
      can(contributor, "post:edit", { ownerId: "u-ctv", status: "changes_requested" }),
    ).toBe(true);
    expect(
      can(contributor, "post:edit", { ownerId: OTHER_ID, status: "draft" }),
    ).toBe(false);
    expect(
      can(contributor, "post:edit", { ownerId: "u-ctv", status: "in_review" }),
    ).toBe(false);
    expect(
      can(contributor, "post:edit", { ownerId: "u-ctv", status: "published" }),
    ).toBe(false);
    expect(can(editor, "post:edit", { ownerId: OTHER_ID, status: "published" })).toBe(true);

    // Cockpit/Studio: contributor chỉ thấy 4 mục workspace, không thấy duyệt bài/đơn/thành viên.
    expect(canAccessStudioSection(contributor, "overview")).toBe(true);
    expect(canAccessStudioSection(contributor, "posts")).toBe(true);
    expect(canAccessStudioSection(contributor, "new-post")).toBe(true);
    expect(canAccessStudioSection(contributor, "media")).toBe(true);
    for (const key of ["review", "applications", "members", "settings"] as const) {
      expect(canAccessStudioSection(contributor, key), key).toBe(false);
    }
    const sections = getAllowedStudioSections(contributor).map((section) => section.key);
    expect(sections).toEqual(["overview", "posts", "new-post", "media"]);

    // Editor thấy hàng chờ đơn; admin thấy thêm thành viên; reader không vào Studio.
    expect(canAccessStudioSection(editor, "applications")).toBe(true);
    expect(canAccessStudioSection(editor, "members")).toBe(true);
    expect(canAccessStudioSection(editor, "settings")).toBe(false);
    expect(canAccessStudioSection(actor("reader"), "overview")).toBe(false);
  });

  it("sections.ts: applications/members đã là mục thật (không còn placeholder), còn 4 placeholder", () => {
    for (const key of ["applications", "members"] as const) {
      const section = requireStudioSection(key);
      expect(section.plannedPhase, key).toBe("");
      expect(section.placeholderNote, key).toBe("");
    }
    const placeholderKeys = (["categories", "analytics", "newsletter", "settings"] as const).filter(
      (key) => requireStudioSection(key).plannedPhase !== "",
    );
    expect(placeholderKeys).toEqual(["categories", "analytics", "newsletter", "settings"]);
  });

  it("footer có link công khai /cong-tac", () => {
    const links = SITE_FOOTER_GROUPS.flatMap((group) => group.links);
    expect(links).toContainEqual({ label: "Gửi bài cộng tác", href: "/cong-tac" });
  });

  it("Server Actions: use server, tự xác thực lại ở server, không nhúng secret", () => {
    const source = read("src", "features", "contributors", "actions.ts");
    expect(source.startsWith('"use server";')).toBe(true);
    expect(source).toContain("requireStudioUser()");
    expect(source).toContain("getAuthenticatedUser()");
    expect(source).toContain("checkContributorRateLimit(");
    expect(source).toContain("parseContributorApplicationInput(");
    expect(source).toContain("parseStudioApplicationReviewInput(");
    expect(source).toContain("parseContributionsModeInput(");
    expect(source).toContain("parseStudioMemberRoleInput(");
    expect(source).not.toMatch(/service_role|SUPABASE_SERVICE|RESEND_API_KEY/);

    const mutations = read("src", "features", "contributors", "mutations.ts");
    expect(mutations.startsWith('"use server"')).toBe(false);
    expect(mutations.startsWith('"use client"')).toBe(false);
    expect(mutations).not.toContain("new Date(");
    expect(mutations).toContain("getCurrentDate()");
    expect(mutations).toContain('can(actor, "contributor:apply")');
    expect(mutations).toContain('can(actor, "application:review")');
    expect(mutations).toContain('can(actor, "site:configure")');
    expect(mutations).toContain('can(actor, "role:change"');
    expect(mutations).toContain("application.approve");
    expect(mutations).toContain("application.reject");
    expect(mutations).toContain("application.withdraw");
    expect(mutations).toContain("application.submit");
    expect(mutations).toContain("member.role_change");
    expect(mutations).toContain("site.contributions_mode");
    expect(mutations).not.toMatch(/service_role|SUPABASE_SERVICE/);

    const email = read("src", "features", "contributors", "email.ts");
    expect(email).toContain("https://api.resend.com/emails");
    expect(email).toContain("RESEND_API_KEY");
    expect(email).toContain("/auth/v1/admin/users/");
    expect(email).not.toMatch(/re_[A-Za-z0-9]{16,}/);
    expect(email).not.toContain("console.log(");

    const model = read("src", "features", "contributors", "model.ts");
    expect(model).not.toMatch(
      /from "@\/db"|from "drizzle-orm"|from "@\/features\/auth\/session"|from "next\//,
    );
    expect(model).not.toContain('"use client"');
  });

  it("route /cong-tac động, đọc phiên; 2 route Studio guard 2 lớp + force-dynamic + noindex", async () => {
    const publicPage = read("src", "app", "cong-tac", "page.tsx");
    expect(publicPage).toContain('export const dynamic = "force-dynamic"');
    expect(publicPage).toContain("getAuthenticatedUser()");
    expect(publicPage).toContain("getPublicContributorPageData(user)");
    expect(publicPage).toContain("buildContributorPageMetadata(");
    expect(publicPage).not.toContain("revalidate =");

    for (const [dir, key] of [
      ["don-cong-tac", "applications"],
      ["thanh-vien", "members"],
    ] as const) {
      const source = read("src", "app", "studio", dir, "page.tsx");
      expect(source, key).toContain('export const dynamic = "force-dynamic"');
      expect(source, key).toContain("await requireStudioUser()");
      expect(source, key).toContain(`requireStudioSection("${key}")`);
      expect(source, key).toContain("guardStudioSection(actor, section.key)");
      expect(source, key).toContain("generateMetadata()");
      expect(source, key).toContain("buildStudioPageMetadata(");
      expect(source, key).not.toContain('"use client"');
      expect(source, key).not.toContain("service_role");
    }

    // Hợp đồng metadata route studio: noindex, nofollow qua buildStudioPageMetadata.
    const metaSource = read("src", "features", "studio", "metadata.ts");
    expect(metaSource).toContain("index: false");
    expect(metaSource).toContain("follow: false");
  });

  it("CSS P3-08: đủ class component dùng và tôn trọng prefers-reduced-motion", () => {
    const css = read("src", "styles", "studio.css");
    for (const selector of [
      ".studio-contributor-actions",
      ".studio-contributor-actions__buttons",
      ".studio-contributor-actions__reason",
      ".studio-contributor-feedback",
      ".studio-contributor-feedback--success",
      ".studio-contributor-feedback--error",
      ".studio-contributor-panel",
      ".studio-contributor-panel__confirm",
      ".studio-contributor-panel__actions",
      ".studio-contributor-message",
      ".studio-contributor-links",
      ".studio-contributor-decision",
      ".studio-contributor-decision__note",
      ".studio-contributor-mode__options",
      ".studio-contributor-mode__option",
      ".studio-contributor-mode__current",
      ".studio-member-role-row",
      ".studio-member-self",
      ".studio-member-control",
      ".studio-member-control__row",
      ".studio-member-control__select",
      ".studio-member-control__confirm",
      ".studio-member-control__actions",
    ]) {
      expect(css, selector).toContain(selector);
    }
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    const reducedBlock = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reducedBlock).toContain(".studio-contributor-mode__option");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\brgba?\(|\bhsla?\(/i);
  });
});
