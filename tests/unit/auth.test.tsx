import { readFileSync } from "node:fs";
import path from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuthPageView } from "@/features/auth/auth-page-view";
import { createAuthCallbackHandler } from "@/features/auth/callback";
import { mapAuthError } from "@/features/auth/errors";
import {
  decideStudioGuard,
  parseAuthCallbackOtpType,
  AUTH_CALLBACK_OTP_TYPES,
} from "@/features/auth/guard";
import { authQueryErrorMessage } from "@/features/auth/messages";
import { AUTH_PAGE_META, buildAuthPageMetadata } from "@/features/auth/metadata";
import {
  AUTH_CALLBACK_PATH,
  AUTH_NEXT_MAX_LENGTH,
  LOGIN_PATH,
  SIGNUP_PATH,
  STUDIO_HOME_PATH,
  buildAuthCallbackUrl,
  buildAuthPageHref,
  buildLoginHref,
  isStudioPath,
  safeNextPath,
} from "@/features/auth/paths";
import { can, canAccessStudio, type AuthActor } from "@/features/auth/permissions";
import {
  AUTH_RATE_LIMIT_RULE,
  checkAuthRateLimit,
  clientIpFromHeaders,
  hashAuthClientIp,
} from "@/features/auth/rate-limit";
import { ROLE_LABELS, ROLE_RANK, USER_ROLES, isUserRole, roleAtLeast } from "@/features/auth/roles";
import { AUTH_EMAIL_MAX_LENGTH, parseAuthEmail, parseAuthOtp } from "@/features/auth/schemas";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");
const render = (element: ReactElement): string => renderToStaticMarkup(element);

const actor = (id: string, role: AuthActor["role"]): AuthActor => ({ id, role });
const READER = actor("u-reader", "reader");
const CONTRIBUTOR = actor("u-contributor", "contributor");
const AUTHOR = actor("u-author", "author");
const EDITOR = actor("u-editor", "editor");
const ADMIN = actor("u-admin", "admin");
const ALL_ACTORS = [READER, CONTRIBUTOR, AUTHOR, EDITOR, ADMIN];
const EDITORS = [EDITOR, ADMIN];

describe("vai trò & ma trận phân quyền (P3-01, docs/03 §7.2)", () => {
  it("5 role đúng thứ tự rank, nhãn tiếng Việt có dấu và guard kiểu", () => {
    expect(USER_ROLES).toEqual(["reader", "contributor", "author", "editor", "admin"]);
    expect(USER_ROLES.map((role) => ROLE_RANK[role])).toEqual([0, 1, 2, 3, 4]);
    expect(ROLE_LABELS).toEqual({
      reader: "Độc giả",
      contributor: "Cộng tác viên",
      author: "Tác giả",
      editor: "Biên tập viên",
      admin: "Quản trị viên",
    });
    for (const role of USER_ROLES) {
      expect(isUserRole(role)).toBe(true);
      expect(roleAtLeast(role, role)).toBe(true);
      expect(roleAtLeast(role, "reader")).toBe(true);
      expect(roleAtLeast(role, "admin")).toBe(role === "admin");
    }
    for (const invalid of ["", "owner", "Admin", "ADMIN", null, undefined, 1, {}]) {
      expect(isUserRole(invalid)).toBe(false);
    }
  });

  it("khách và mọi role đọc được nội dung public", () => {
    expect(can(null, "public:read")).toBe(true);
    for (const user of ALL_ACTORS) expect(can(user, "public:read")).toBe(true);
  });

  it("auth null hoặc role không hợp lệ bị chặn mọi hành động cần đăng nhập", () => {
    const forged = { id: "u-x", role: "superadmin" } as unknown as AuthActor;
    expect(can(null, "studio:access")).toBe(false);
    expect(can(null, "post:create")).toBe(false);
    expect(can(forged, "studio:access")).toBe(false);
    expect(can(forged, "post:create")).toBe(false);
    expect(can(forged, "site:configure")).toBe(false);
  });

  it("gửi đơn cộng tác chỉ dành cho reader", () => {
    expect(can(READER, "contributor:apply")).toBe(true);
    for (const user of [CONTRIBUTOR, AUTHOR, EDITOR, ADMIN]) {
      expect(can(user, "contributor:apply")).toBe(false);
    }
    expect(can(null, "contributor:apply")).toBe(false);
  });

  it("studio:access mở từ contributor trở lên; reader bị chặn", () => {
    expect(canAccessStudio(READER)).toBe(false);
    expect(canAccessStudio(null)).toBe(false);
    for (const user of [CONTRIBUTOR, AUTHOR, EDITOR, ADMIN]) {
      expect(canAccessStudio(user)).toBe(true);
      expect(can(user, "studio:access")).toBe(true);
    }
  });

  it("tạo bản nháp: contributor trở lên", () => {
    expect(can(READER, "post:create")).toBe(false);
    for (const user of [CONTRIBUTOR, AUTHOR, EDITOR, ADMIN]) {
      expect(can(user, "post:create")).toBe(true);
    }
  });

  it("sửa bài: contributor/author chỉ bài của mình ở draft/changes_requested; editor/admin mọi bài trừ archived", () => {
    for (const user of [CONTRIBUTOR, AUTHOR]) {
      for (const status of ["draft", "changes_requested"] as const) {
        expect(can(user, "post:edit", { ownerId: user.id, status })).toBe(true);
      }
      for (const status of ["in_review", "scheduled", "published", "archived"] as const) {
        expect(can(user, "post:edit", { ownerId: user.id, status })).toBe(false);
      }
      expect(can(user, "post:edit", { ownerId: "u-other", status: "draft" })).toBe(false);
      expect(can(user, "post:edit", { ownerId: user.id })).toBe(false);
      expect(can(user, "post:edit", { status: "draft" })).toBe(false);
    }
    for (const user of EDITORS) {
      for (const status of ["draft", "in_review", "changes_requested", "scheduled", "published"] as const) {
        expect(can(user, "post:edit", { ownerId: "u-other", status })).toBe(true);
      }
      expect(can(user, "post:edit", { ownerId: "u-other", status: "archived" })).toBe(false);
      expect(can(user, "post:edit", {})).toBe(true);
    }
    expect(can(READER, "post:edit", { ownerId: READER.id, status: "draft" })).toBe(false);
    expect(can(null, "post:edit", { ownerId: "u-x", status: "draft" })).toBe(false);
  });

  it("gửi duyệt: contributor/author gửi bài mình từ draft/changes_requested; editor/admin gửi bài chưa lưu trữ", () => {
    for (const user of [CONTRIBUTOR, AUTHOR]) {
      expect(can(user, "post:submit_review", { ownerId: user.id, status: "draft" })).toBe(true);
      expect(can(user, "post:submit_review", { ownerId: user.id, status: "changes_requested" })).toBe(
        true,
      );
      expect(can(user, "post:submit_review", { ownerId: user.id, status: "in_review" })).toBe(false);
      expect(can(user, "post:submit_review", { ownerId: user.id, status: "published" })).toBe(false);
      expect(can(user, "post:submit_review", { ownerId: "u-other", status: "draft" })).toBe(false);
    }
    for (const user of EDITORS) {
      expect(can(user, "post:submit_review", { ownerId: "u-other", status: "in_review" })).toBe(true);
      expect(can(user, "post:submit_review", { ownerId: "u-other", status: "archived" })).toBe(
        false,
      );
    }
    expect(can(READER, "post:submit_review", { ownerId: READER.id, status: "draft" })).toBe(false);
  });

  it("publish: contributor không bao giờ được publish; author chỉ bài của mình; editor/admin mọi bài trừ archived", () => {
    for (const status of ["draft", "in_review", "changes_requested", "scheduled", "published"] as const) {
      expect(can(CONTRIBUTOR, "post:publish", { ownerId: CONTRIBUTOR.id, status })).toBe(false);
      expect(can(AUTHOR, "post:publish", { ownerId: AUTHOR.id, status })).toBe(true);
      expect(can(AUTHOR, "post:publish", { ownerId: "u-other", status })).toBe(false);
      for (const editor of EDITORS) {
        expect(can(editor, "post:publish", { ownerId: "u-other", status })).toBe(true);
      }
    }
    expect(can(AUTHOR, "post:publish", { ownerId: AUTHOR.id, status: "archived" })).toBe(false);
    expect(can(READER, "post:publish", { ownerId: READER.id, status: "draft" })).toBe(false);
    expect(can(null, "post:publish", { ownerId: AUTHOR.id, status: "draft" })).toBe(false);
  });

  it("post:edit_any chỉ editor/admin", () => {
    for (const user of EDITORS) expect(can(user, "post:edit_any")).toBe(true);
    for (const user of [READER, CONTRIBUTOR, AUTHOR, null]) {
      expect(can(user, "post:edit_any")).toBe(false);
    }
  });

  it("media:view — contributor chỉ media của mình, author trở lên xem tất cả", () => {
    expect(can(CONTRIBUTOR, "media:view", { ownerId: CONTRIBUTOR.id })).toBe(true);
    expect(can(CONTRIBUTOR, "media:view", { ownerId: "u-other" })).toBe(false);
    expect(can(CONTRIBUTOR, "media:view")).toBe(false);
    for (const user of [AUTHOR, EDITOR, ADMIN]) {
      expect(can(user, "media:view", { ownerId: "u-other" })).toBe(true);
      expect(can(user, "media:view")).toBe(true);
    }
    expect(can(READER, "media:view", { ownerId: READER.id })).toBe(false);
    expect(can(null, "media:view", { ownerId: "u-x" })).toBe(false);
  });

  it("upload media từ contributor; quản lý media/taxonomy/đơn cộng tác/newsletter từ editor", () => {
    expect(can(READER, "media:upload")).toBe(false);
    for (const user of [CONTRIBUTOR, AUTHOR, EDITOR, ADMIN]) {
      expect(can(user, "media:upload")).toBe(true);
    }
    for (const action of [
      "media:manage_any",
      "taxonomy:manage",
      "application:review",
      "newsletter:manage",
    ] as const) {
      for (const user of [READER, CONTRIBUTOR, AUTHOR, null]) {
        expect(can(user, action), `${action} ${user?.role ?? "null"}`).toBe(false);
      }
      for (const user of EDITORS) expect(can(user, action)).toBe(true);
    }
  });

  it("đổi role: không ai tự đổi role của mình; admin đổi người khác; editor chỉ duyệt reader → contributor", () => {
    const targetUserId = "u-target";
    for (const user of ALL_ACTORS) {
      expect(can(user, "role:change", { targetUserId: user.id, targetRole: "admin" })).toBe(false);
      expect(can(user, "role:change", { targetUserId: user.id, targetRole: "contributor" })).toBe(
        false,
      );
    }
    for (const targetRole of USER_ROLES) {
      expect(can(ADMIN, "role:change", { targetUserId, targetRole })).toBe(true);
      expect(
        can(ADMIN, "role:change", { targetUserId, targetRole, targetCurrentRole: "reader" }),
      ).toBe(true);
    }
    expect(can(ADMIN, "role:change", { targetUserId })).toBe(false);
    expect(
      can(ADMIN, "role:change", {
        targetUserId,
        targetRole: "owner" as unknown as AuthActor["role"],
      }),
    ).toBe(false);

    expect(
      can(EDITOR, "role:change", {
        targetUserId,
        targetRole: "contributor",
        targetCurrentRole: "reader",
      }),
    ).toBe(true);
    for (const [targetRole, current] of [
      ["contributor", "contributor"],
      ["contributor", "author"],
      ["author", "reader"],
      ["editor", "contributor"],
      ["admin", "reader"],
      ["reader", "contributor"],
    ] as const) {
      expect(
        can(EDITOR, "role:change", {
          targetUserId,
          targetRole,
          targetCurrentRole: current,
        }),
        `${current} → ${targetRole}`,
      ).toBe(false);
    }
    expect(can(EDITOR, "role:change", { targetUserId, targetRole: "contributor" })).toBe(false);

    for (const user of [READER, CONTRIBUTOR, AUTHOR]) {
      expect(
        can(user, "role:change", {
          targetUserId,
          targetRole: "contributor",
          targetCurrentRole: "reader",
        }),
      ).toBe(false);
    }
    expect(
      can(null, "role:change", {
        targetUserId,
        targetRole: "contributor",
        targetCurrentRole: "reader",
      }),
    ).toBe(false);
  });

  it("analytics:view — own cho author+ (chỉ bài mình), any cho editor+; author không xem tổng", () => {
    expect(can(CONTRIBUTOR, "analytics:view", { scope: "own", ownerId: CONTRIBUTOR.id })).toBe(
      false,
    );
    expect(can(AUTHOR, "analytics:view", { scope: "own", ownerId: AUTHOR.id })).toBe(true);
    expect(can(AUTHOR, "analytics:view", { scope: "own", ownerId: "u-other" })).toBe(false);
    expect(can(AUTHOR, "analytics:view", { scope: "own" })).toBe(true);
    expect(can(AUTHOR, "analytics:view")).toBe(false);
    expect(can(AUTHOR, "analytics:view", { scope: "any" })).toBe(false);
    for (const user of EDITORS) {
      expect(can(user, "analytics:view")).toBe(true);
      expect(can(user, "analytics:view", { scope: "any" })).toBe(true);
      expect(can(user, "analytics:view", { scope: "own", ownerId: "u-other" })).toBe(false);
    }
    expect(can(READER, "analytics:view", { scope: "own", ownerId: READER.id })).toBe(false);
    expect(can(null, "analytics:view")).toBe(false);
  });

  it("cấu hình site / xoá dữ liệu chỉ admin", () => {
    for (const action of ["site:configure", "data:delete"] as const) {
      expect(can(ADMIN, action)).toBe(true);
      for (const user of [READER, CONTRIBUTOR, AUTHOR, EDITOR, null]) {
        expect(can(user, action)).toBe(false);
      }
    }
  });

  it("hồi quy: contributor không thể publish, không sửa bài người khác, không đổi role", () => {
    expect(
      can(CONTRIBUTOR, "post:publish", { ownerId: CONTRIBUTOR.id, status: "in_review" }),
    ).toBe(false);
    expect(
      can(CONTRIBUTOR, "post:edit", { ownerId: AUTHOR.id, status: "changes_requested" }),
    ).toBe(false);
    expect(
      can(CONTRIBUTOR, "role:change", {
        targetUserId: "u-x",
        targetRole: "author",
        targetCurrentRole: "reader",
      }),
    ).toBe(false);
  });
});

describe("đường dẫn auth & chống open redirect (P3-01)", () => {
  it("hằng số đường dẫn đúng", () => {
    expect(LOGIN_PATH).toBe("/dang-nhap");
    expect(SIGNUP_PATH).toBe("/dang-ky");
    expect(AUTH_CALLBACK_PATH).toBe("/auth/callback");
    expect(STUDIO_HOME_PATH).toBe("/studio");
    expect(AUTH_NEXT_MAX_LENGTH).toBeGreaterThanOrEqual(256);
  });

  it("safeNextPath giữ đường dẫn nội bộ và query, bỏ hash", () => {
    expect(safeNextPath("/studio")).toBe("/studio");
    expect(safeNextPath("  /studio/bai-viet?tab=nhap&page=2#top  ")).toBe(
      "/studio/bai-viet?tab=nhap&page=2",
    );
    expect(safeNextPath("/bai-viet/abc")).toBe("/bai-viet/abc");
    expect(safeNextPath("/studio", "/fallback")).toBe("/studio");
  });

  it("safeNextPath chặn URL ngoài, protocol-relative, backslash/control, vòng lặp auth, quá dài", () => {
    const bad = [
      null,
      undefined,
      42,
      "",
      "   ",
      "studio",
      "https://evil.example/studio",
      "http://localhost/studio",
      "//evil.example/studio",
      "///evil.example",
      "/\\evil.example",
      "/%2f%2fevil.example",
      "/%5cevil.example",
      "/studio\n.hack",
      "/studio\t",
      "javascript:alert(1)",
      "/dang-nhap",
      "/dang-nhap?next=/studio",
      "/dang-ky",
      "/auth/callback",
      "/auth/anything",
      `/${"a".repeat(AUTH_NEXT_MAX_LENGTH)}`,
    ];
    for (const input of bad) {
      expect(safeNextPath(input), String(input)).toBe("/studio");
    }
    expect(safeNextPath("/dang-nhap", "/custom")).toBe("/custom");
  });

  it("isStudioPath chỉ khớp /studio và cây con", () => {
    expect(isStudioPath("/studio")).toBe(true);
    expect(isStudioPath("/studio/")).toBe(true);
    expect(isStudioPath("/studio/bai-viet/1")).toBe(true);
    for (const value of ["/", "/studio-x", "/studiox", "/bai-viet/studio", "/STUDIO"]) {
      expect(isStudioPath(value), value).toBe(false);
    }
  });

  it("buildLoginHref/buildAuthPageHref/buildAuthCallbackUrl luôn khử next xấu", () => {
    expect(buildLoginHref("/studio/bai-viet?tab=nhap")).toBe(
      "/dang-nhap?next=%2Fstudio%2Fbai-viet%3Ftab%3Dnhap",
    );
    expect(buildLoginHref("//evil.example")).toBe("/dang-nhap?next=%2Fstudio");
    expect(buildLoginHref(undefined, "khong-du-quyen")).toBe(
      "/dang-nhap?next=%2Fstudio&loi=khong-du-quyen",
    );
    expect(buildLoginHref("/studio", "cau-hinh")).toBe(
      "/dang-nhap?next=%2Fstudio&loi=cau-hinh",
    );

    expect(buildAuthPageHref(SIGNUP_PATH)).toBe("/dang-ky");
    expect(buildAuthPageHref(LOGIN_PATH, "/studio")).toBe("/dang-nhap");
    expect(buildAuthPageHref(SIGNUP_PATH, "/studio/bai-viet?tab=nhap")).toBe(
      "/dang-ky?next=%2Fstudio%2Fbai-viet%3Ftab%3Dnhap",
    );
    expect(buildAuthPageHref(LOGIN_PATH, "https://evil.example")).toBe("/dang-nhap");

    expect(buildAuthCallbackUrl("https://matchanews.example/", "/studio/bai-viet")).toBe(
      "https://matchanews.example/auth/callback?next=%2Fstudio%2Fbai-viet",
    );
    expect(buildAuthCallbackUrl("https://matchanews.example", "//evil.example")).toBe(
      "https://matchanews.example/auth/callback?next=%2Fstudio",
    );
  });
});

describe("schema & thông báo lỗi auth (P3-01)", () => {
  it("parseAuthEmail trim, lowercase, kiểm định dạng và độ dài", () => {
    expect(parseAuthEmail("  Ban@ViDu.VN ")).toBe("ban@vidu.vn");
    expect(AUTH_EMAIL_MAX_LENGTH).toBe(254);
    for (const invalid of [
      "",
      "ban",
      "ban@",
      "@vidu.vn",
      "ban@vidu",
      "ban vidu@vidu.vn",
      "ban@vidu..vn",
      `${"a".repeat(250)}@vidu.vn`,
      null,
      undefined,
      123,
      {},
    ]) {
      expect(parseAuthEmail(invalid), String(invalid)).toBeNull();
    }
  });

  it("parseAuthOtp yêu cầu đúng 6 chữ số", () => {
    expect(parseAuthOtp("123456")).toBe("123456");
    expect(parseAuthOtp(" 654321 ")).toBe("654321");
    for (const invalid of ["", "12345", "1234567", "12345a", "12 456", "-12345", null, undefined, 123456]) {
      expect(parseAuthOtp(invalid), String(invalid)).toBeNull();
    }
  });

  it("mapAuthError trả tiếng Việt thân thiện, không lộ message thô", () => {
    const secret = "duplicate key value violates unique constraint auth.users_email";
    const cases = [
      [{ code: "over_email_send_rate_limit", message: secret }, "send-login", "email"],
      [{ status: 429, message: secret }, "send-signup", "email"],
      [{ code: "otp_expired", message: secret }, "verify", "token"],
      [{ status: 401, message: secret }, "verify", "token"],
      [{ code: "provider_disabled", message: secret }, "oauth", "form"],
      [{ code: "email_address_invalid", message: secret }, "send-signup", "email"],
      [{ code: "user_not_found", message: secret }, "send-login", "email"],
      [{ code: "user_already_exists", message: secret }, "send-signup", "email"],
      [{ code: "unexpected_failure", message: secret }, "oauth", "form"],
      [{ message: secret }, "send-login", "form"],
      [{ message: secret }, "send-signup", "form"],
      [{ message: secret }, "verify", "token"],
      [null, "send-signup", "form"],
    ] as const;
    for (const [error, context, field] of cases) {
      const mapped = mapAuthError(error, context);
      expect(mapped.field, `${context} ${JSON.stringify(error)}`).toBe(field);
      expect(mapped.message.length).toBeGreaterThan(10);
      expect(mapped.message).not.toContain(secret);
      expect(mapped.message).not.toContain("violates");
      expect(mapped.message).not.toContain("unique");
    }
    expect(mapAuthError({ code: "otp_expired" }, "verify").message).toContain("Mã xác nhận");
    expect(mapAuthError({ code: "provider_disabled" }, "oauth").message).toContain("Google");
    expect(mapAuthError({ status: 429 }, "verify").message).toContain("vài phút");
  });

  it("authQueryErrorMessage map mã query, mã lạ trả null", () => {
    expect(authQueryErrorMessage("callback")).toContain("Liên kết đăng nhập");
    expect(authQueryErrorMessage("google")).toContain("Google");
    expect(authQueryErrorMessage("cau-hinh")).toContain("chưa được cấu hình");
    expect(authQueryErrorMessage("khong-du-quyen")).toContain("chưa có quyền");
    for (const unknown of [null, undefined, "", "khac", "<script>"]) {
      expect(authQueryErrorMessage(unknown)).toBeNull();
    }
  });

  it("rate limit auth: 10 lượt/phút/IP hash, IP khác không ảnh hưởng, hết cửa sổ mở lại", () => {
    expect(AUTH_RATE_LIMIT_RULE).toEqual({ limit: 10, windowMs: 60_000 });
    let now = 1_000_000;
    const limiter = new SlidingWindowRateLimiter({ now: () => now });
    for (let index = 0; index < 10; index += 1) {
      const result = checkAuthRateLimit(limiter, "203.0.113.7");
      expect(result.allowed, `lần ${index + 1}`).toBe(true);
    }
    const blocked = checkAuthRateLimit(limiter, "203.0.113.7");
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
    expect(checkAuthRateLimit(limiter, "198.51.100.9").allowed).toBe(true);

    expect(limiter.peek(hashAuthClientIp("203.0.113.7"), AUTH_RATE_LIMIT_RULE).hits).toBe(10);
    now += 60_001;
    expect(checkAuthRateLimit(limiter, "203.0.113.7").allowed).toBe(true);
  });

  it("clientIpFromHeaders lấy IP đầu tiên từ x-forwarded-for, fallback x-real-ip/unknown; hash không lộ IP", () => {
    const headersOf = (values: Record<string, string>) => ({
      get: (name: string) => values[name] ?? null,
    });
    expect(clientIpFromHeaders(headersOf({ "x-forwarded-for": " 203.0.113.1 , 10.0.0.1" }))).toBe(
      "203.0.113.1",
    );
    expect(clientIpFromHeaders(headersOf({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIpFromHeaders(headersOf({}))).toBe("unknown");
    expect(clientIpFromHeaders(headersOf({ "x-forwarded-for": "1".repeat(300) })).length).toBe(128);

    const hash = hashAuthClientIp("203.0.113.1");
    expect(hash).toMatch(/^[0-9a-f]{32}$/);
    expect(hash).not.toContain("203.0.113.1");
    expect(hash).toBe(hashAuthClientIp("203.0.113.1"));
    expect(hash).not.toBe(hashAuthClientIp("203.0.113.2"));
  });
});

describe("route guard /studio thuần (P3-01)", () => {
  const user = { id: "u-1" };

  it("thiếu env Supabase → fail closed về đăng nhập kèm mã cau-hinh", () => {
    expect(
      decideStudioGuard({ configured: false, user, role: "admin", nextPath: "/studio" }),
    ).toEqual({ action: "redirect", location: "/dang-nhap?next=%2Fstudio&loi=cau-hinh" });
  });

  it("chưa đăng nhập → redirect /dang-nhap?next=... giữ nguyên đường dẫn", () => {
    expect(
      decideStudioGuard({
        configured: true,
        user: null,
        role: null,
        nextPath: "/studio/bai-viet?tab=nhap",
      }),
    ).toEqual({
      action: "redirect",
      location: "/dang-nhap?next=%2Fstudio%2Fbai-viet%3Ftab%3Dnhap",
    });
  });

  it("next xấu bị khử về /studio", () => {
    const decision = decideStudioGuard({
      configured: true,
      user: null,
      role: null,
      nextPath: "//evil.example",
    });
    expect(decision).toEqual({ action: "redirect", location: "/dang-nhap?next=%2Fstudio" });
  });

  it("reader, role thiếu/sai hoặc role giả từ nguồn khác đều bị chặn", () => {
    for (const role of ["reader", null, undefined, "", "owner", "ADMIN", 1]) {
      const decision = decideStudioGuard({
        configured: true,
        user,
        role,
        nextPath: "/studio",
      });
      expect(decision, String(role)).toEqual({
        action: "redirect",
        location: "/dang-nhap?next=%2Fstudio&loi=khong-du-quyen",
      });
    }
  });

  it("contributor/author/editor/admin được vào Studio", () => {
    for (const role of ["contributor", "author", "editor", "admin"]) {
      expect(decideStudioGuard({ configured: true, user, role, nextPath: "/studio" })).toEqual({
        action: "allow",
      });
    }
  });

  it("parseAuthCallbackOtpType chỉ nhận allowlist magiclink/signup/email", () => {
    expect(AUTH_CALLBACK_OTP_TYPES).toEqual(["magiclink", "signup", "email"]);
    for (const type of AUTH_CALLBACK_OTP_TYPES) expect(parseAuthCallbackOtpType(type)).toBe(type);
    for (const invalid of ["recovery", "invite", "email_change", "EMAIL", "", null, undefined, 1]) {
      expect(parseAuthCallbackOtpType(invalid)).toBeNull();
    }
  });
});

describe("callback /auth/callback (P3-01)", () => {
  const ORIGIN = "https://matchanews.example";
  const requestOf = (query: string) =>
    new Request(`https://matchanews.example/auth/callback${query}`);

  function recordingDeps() {
    const calls: Array<Record<string, unknown>> = [];
    return {
      calls,
      deps: {
        siteOrigin: () => ORIGIN,
        exchangeCode: async (code: string) => {
          calls.push({ kind: "exchange", code });
          return { error: null };
        },
        verifyOtp: async (params: { tokenHash: string; type: string }) => {
          calls.push({ kind: "verify", ...params });
          return { error: null };
        },
      },
    };
  }

  it("?code= gọi exchangeCodeForSession rồi redirect về next an toàn", async () => {
    const { calls, deps } = recordingDeps();
    const handler = createAuthCallbackHandler(deps);
    const response = await handler(requestOf("?code=abc123&next=%2Fstudio%2Fbai-viet%3Ftab%3Dnhap"));
    expect(calls).toEqual([{ kind: "exchange", code: "abc123" }]);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      `${ORIGIN}/studio/bai-viet?tab=nhap`,
    );
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("pragma")).toBe("no-cache");
    expect(response.headers.get("expires")).toBe("0");
  });

  it("?token_hash=&type= gọi verifyOtp với allowlist type", async () => {
    const { calls, deps } = recordingDeps();
    const handler = createAuthCallbackHandler(deps);
    const response = await handler(
      requestOf("?token_hash=tok_abc&type=magiclink&next=%2Fstudio"),
    );
    expect(calls).toEqual([{ kind: "verify", tokenHash: "tok_abc", type: "magiclink" }]);
    expect(response.headers.get("location")).toBe(`${ORIGIN}/studio`);

    for (const type of ["signup", "email"]) {
      const second = recordingDeps();
      await createAuthCallbackHandler(second.deps)(
        requestOf(`?token_hash=tok_${type}&type=${type}`),
      );
      expect(second.calls).toEqual([{ kind: "verify", tokenHash: `tok_${type}`, type }]);
    }
  });

  it("thiếu tham số, type lạ, token quá dài → không gọi Supabase, redirect về đăng nhập kèm next an toàn", async () => {
    const unsafeQueries: Array<Record<string, string>> = [
      { next: "/studio/bai-viet?tab=nhap" },
      { token_hash: "abc", next: "/studio/bai-viet?tab=nhap" },
      { token_hash: "abc", type: "recovery", next: "/studio/bai-viet?tab=nhap" },
      { token_hash: "abc", type: "invite", next: "/studio/bai-viet?tab=nhap" },
      { code: "", next: "/studio/bai-viet?tab=nhap" },
      { code: "a".repeat(1025), next: "/studio/bai-viet?tab=nhap" },
      { token_hash: "a".repeat(1025), type: "email", next: "/studio/bai-viet?tab=nhap" },
    ];
    for (const params of unsafeQueries) {
      const { calls, deps } = recordingDeps();
      const response = await createAuthCallbackHandler(deps)(
        requestOf(`?${new URLSearchParams(params).toString()}`),
      );
      expect(calls, JSON.stringify(params)).toEqual([]);
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(
        `${ORIGIN}/dang-nhap?next=%2Fstudio%2Fbai-viet%3Ftab%3Dnhap&loi=callback`,
      );
    }
  });

  it("Supabase trả lỗi hoặc throw → redirect ?loi=callback, không lộ message", async () => {
    const secret = "invalid flow state: internal secret";
    const failed = createAuthCallbackHandler({
      siteOrigin: () => ORIGIN,
      exchangeCode: async () => ({ error: { code: "bad_code_verifier", message: secret } }),
      verifyOtp: async () => ({ error: null }),
    });
    const response = await failed(requestOf("?code=bad&next=%2Fstudio"));
    expect(response.headers.get("location")).toBe(
      `${ORIGIN}/dang-nhap?next=%2Fstudio&loi=callback`,
    );
    expect(response.headers.get("location")).not.toContain("secret");
    expect(response.headers.get("location")).not.toContain("bad_code_verifier");

    const thrown = createAuthCallbackHandler({
      siteOrigin: () => ORIGIN,
      exchangeCode: async () => {
        throw new Error(secret);
      },
      verifyOtp: async () => ({ error: null }),
    });
    const thrownResponse = await thrown(requestOf("?code=bad"));
    expect(thrownResponse.headers.get("location")).toBe(
      `${ORIGIN}/dang-nhap?next=%2Fstudio&loi=callback`,
    );
    expect(thrownResponse.headers.get("location")).not.toContain("secret");
  });

  it("next xấu/open redirect/vòng lặp auth bị khử về /studio", async () => {
    for (const next of [
      "https%3A%2F%2Fevil.example",
      "%2F%2Fevil.example",
      "%2Fdang-nhap",
      "%2Fdang-ky",
      "%2Fauth%2Fcallback",
      "%2F%5Cevil.example",
    ]) {
      const { deps } = recordingDeps();
      const response = await createAuthCallbackHandler(deps)(requestOf(`?code=ok&next=${next}`));
      expect(response.headers.get("location"), next).toBe(`${ORIGIN}/studio`);
    }
  });

  it("env site lỗi vẫn redirect được về origin mặc định (không crash)", async () => {
    const { deps } = recordingDeps();
    const handler = createAuthCallbackHandler({
      ...deps,
      siteOrigin: () => {
        throw new Error("missing env");
      },
    });
    const response = await handler(requestOf("?code=ok&next=%2Fstudio"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost/studio");
  });

  it("route file động, không cache, dùng handler chung", () => {
    const source = read("src", "app", "auth", "callback", "route.ts");
    expect(source).toContain('export const dynamic = "force-dynamic"');
    expect(source).toContain("createAuthCallbackHandler");
    expect(source).toContain("export function GET");
    expect(source).not.toContain("getSession(");
  });
});

describe("metadata & trang đăng nhập/đăng ký (P3-01)", () => {
  const SITE = "https://matchanews.example/";

  it("metadata luôn noindex, nofollow ở mọi môi trường; canonical sạch; OG/Twitter 1200×630", () => {
    for (const kind of ["login", "signup"] as const) {
      const meta = buildAuthPageMetadata({ kind, siteUrl: SITE });
      const expected = AUTH_PAGE_META[kind];
      expect(meta.title).toBe(expected.title);
      expect(meta.description).toBe(expected.description);
      expect(meta.description!.length).toBeGreaterThanOrEqual(80);
      expect(meta.description!.length).toBeLessThanOrEqual(170);
      expect(meta.alternates?.canonical).toBe(`https://matchanews.example${expected.path}`);
      expect(meta.robots).toBe("noindex, nofollow");
      expect(String(meta.robots)).not.toContain("index, follow");
      expect(meta.openGraph).toMatchObject({
        url: `https://matchanews.example${expected.path}`,
        images: [
          expect.objectContaining({
            width: 1200,
            height: 630,
            alt: expected.title,
          }),
        ],
      });
      expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
    }
    expect(AUTH_PAGE_META.login.title).toBe("Đăng nhập");
    expect(AUTH_PAGE_META.signup.title).toBe("Đăng ký tài khoản");
    expect(AUTH_PAGE_META.login.description).toMatch(/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i);
  });

  it("route /dang-nhap & /dang-ky dùng metadata auth, ISR 3600s, không đọc searchParams ở server", () => {
    for (const [dir, kind] of [
      ["dang-nhap", "login"],
      ["dang-ky", "signup"],
    ] as const) {
      const source = read("src", "app", dir, "page.tsx");
      expect(source, dir).toContain("export const revalidate = 3600");
      expect(source).toContain("generateMetadata");
      expect(source).toContain(`buildAuthPageMetadata({ kind: "${kind}"`);
      expect(source).toContain(`<AuthPageView kind="${kind}" />`);
      expect(source).not.toContain('"use client"');
      expect(source).not.toContain("searchParams");
      expect(source).not.toContain("JsonLd");
    }
  });

  it("view trang auth SSR: đúng 1 <h1>, main#main-content, form email + Google, link chuyển trang, không JSON-LD", () => {
    const loginHtml = render(
      <AuthPageView kind="login" today="2026-12-26T09:00:00+07:00" />,
    );
    const signupHtml = render(
      <AuthPageView kind="signup" today="2026-12-26T09:00:00+07:00" />,
    );

    for (const [html, heading, otherHref] of [
      [loginHtml, "Đăng nhập", "/dang-ky"],
      [signupHtml, "Đăng ký tài khoản", "/dang-nhap"],
    ] as const) {
      expect(html.match(/<h1[\s>]/g) ?? []).toHaveLength(1);
      expect(html).toContain(`<h1`);
      expect(html).toContain(heading);
      expect(html).toContain('id="main-content"');
      expect(html).toContain('name="email"');
      expect(html).toContain('type="email"');
      expect(html).toContain("Tiếp tục với Google");
      expect(html).toContain(`href="${otherHref}"`);
      expect(html).toContain("<footer");
      expect(html).not.toContain("application/ld+json");
      expect(html).not.toContain("NewsArticle");
    }
    expect(loginHtml).toContain("Vào bằng email hoặc Google");
    expect(signupHtml).toContain("Bắt đầu bằng email hoặc Google");
    expect(signupHtml).toContain("Tạo tài khoản và nhận mã");
    expect(loginHtml).toContain("Nhận mã đăng nhập");
    expect(signupHtml).toContain("Tài khoản mới bắt đầu với vai trò Độc giả");
    expect(loginHtml).toContain("Tài khoản mới mặc định là Độc giả");
  });

  it("form auth là client lá nhỏ, không import Supabase/DB; actions có rate limit + Zod + mapAuthError", () => {
    const formSource = read("src", "features", "auth", "auth-form.tsx");
    expect(formSource.startsWith('"use client";')).toBe(true);
    expect(formSource).not.toContain("@supabase/");
    expect(formSource).not.toContain("@/lib/supabase");
    expect(formSource).not.toContain("@/db");
    expect(formSource).not.toContain("service_role");

    const actionsSource = read("src", "features", "auth", "actions.ts");
    expect(actionsSource.startsWith('"use server";')).toBe(true);
    expect(actionsSource).toContain("parseAuthEmail");
    expect(actionsSource).toContain("parseAuthOtp");
    expect(actionsSource).toContain("mapAuthError");
    expect(actionsSource).toContain("checkAuthRateLimit");
    expect(actionsSource).toContain("signInWithOtp");
    expect(actionsSource).toContain("verifyOtp");
    expect(actionsSource).toContain("signInWithOAuth");
    expect(actionsSource).toContain("signOut");
    expect(actionsSource).toContain("shouldCreateUser: mode === \"signup\"");
    expect(actionsSource).toContain("skipBrowserRedirect: true");
    expect(actionsSource).not.toContain("role:");
    expect(actionsSource).not.toContain("getSession(");
    expect(actionsSource).not.toContain("service_role");
  });

  it("trang auth/studio được thêm vào audit a11y; studio không được có HTML tĩnh", () => {
    const audit = read("scripts", "audit-a11y.mjs");
    expect(audit).toContain('id: "dang-nhap"');
    expect(audit).toContain('id: "dang-ky"');
    expect(audit).toContain('expectedRobots: ["noindex, nofollow"]');
    expect(audit).toContain("studio-static-html");
    expect(audit).toContain("auth-");
  });
});
