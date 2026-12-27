import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StatusBadge, STATUS_BADGE_TONE } from "@/components/studio/status-badge";
import { formatStatValue } from "@/components/studio/stat-card";
import { canAccessStudio, type AuthActor, type PostStatus } from "@/features/auth/permissions";
import { ROLE_LABELS, USER_ROLES, type UserRole } from "@/features/auth/roles";
import { StudioDashboardView } from "@/features/studio/dashboard-view";
import { guardStudioSection } from "@/features/studio/guard";
import { buildStudioPageMetadata } from "@/features/studio/metadata";
import {
  ROLE_DASHBOARD_DESCRIPTIONS,
  buildRecentPostHref,
  buildStudioDashboardData,
  buildStudioRecentPost,
  buildStudioShortcuts,
  buildStudioViewer,
  createFailedStudioPostSummary,
  normalizeStudioAnnouncement,
  sanitizeStudioHref,
} from "@/features/studio/model";
import {
  findActiveStudioHref,
  findStudioNavItemByHref,
  isStudioNavHrefActive,
} from "@/features/studio/nav-active";
import { StudioPlaceholderView } from "@/features/studio/placeholder-view";
import {
  STUDIO_FORBIDDEN_PATH,
  buildStudioNav,
  canAccessStudioSection,
  getAllowedStudioSections,
  requireStudioSection,
} from "@/features/studio/sections";
import { POST_STATUS_LABELS, isPostStatus, isPostVisibility } from "@/features/studio/status";
import type {
  StudioDashboardData,
  StudioPostSummary,
  StudioRecentPostRow,
  StudioSectionKey,
  StudioViewer,
} from "@/features/studio/types";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");

const ALL_KEYS: readonly StudioSectionKey[] = [
  "overview",
  "posts",
  "new-post",
  "media",
  "review",
  "categories",
  "applications",
  "analytics",
  "newsletter",
  "members",
  "settings",
];

const actor = (role: UserRole, id = "user-1"): AuthActor => ({ id, role });

function makeViewer(role: UserRole, overrides: Partial<StudioViewer> = {}): StudioViewer {
  return {
    displayName: "Bạn Cộng Tác",
    email: "ban@matchanews.example",
    role,
    roleLabel: ROLE_LABELS[role],
    ...overrides,
  };
}

function makeRow(overrides: Partial<StudioRecentPostRow> = {}): StudioRecentPostRow {
  return {
    id: "post-1",
    slug: "bai-mau-mot",
    title: "Bài mẫu một",
    status: "draft",
    visibility: "private",
    noindex: false,
    authorId: "user-1",
    authorName: "Bạn Cộng Tác",
    categoryName: "Công nghệ",
    updatedAt: new Date("2026-12-20T03:30:00.000Z"),
    ...overrides,
  };
}

function makeSummary(overrides: Partial<StudioPostSummary> = {}): StudioPostSummary {
  return { ok: true, counts: {}, recent: [], totalPosts: 0, ...overrides };
}

function makeData(
  role: UserRole,
  options: { summary?: Partial<StudioPostSummary>; announcement?: { text: string; href?: string } | null } = {},
): StudioDashboardData {
  const summary = { ...makeSummary(), ...options.summary };
  return buildStudioDashboardData({
    actor: actor(role),
    summary,
    announcement: options.announcement ?? null,
  });
}

function captureRedirect(run: () => void): string | null {
  try {
    run();
    return null;
  } catch (error) {
    const digest = (error as { digest?: unknown }).digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT;")) return digest;
    throw error;
  }
}

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/features/auth/session");
  vi.doUnmock("@/features/auth/actions");
  vi.doUnmock("@/features/studio/queries");
  vi.restoreAllMocks();
});

describe("Studio nav theo vai trò (P3-02)", () => {
  it("ma trận quyền vào từng mục khớp 5 vai trò", () => {
    expect(canAccessStudio(actor("reader"))).toBe(false);
    expect(canAccessStudio(actor("contributor"))).toBe(true);
    expect(canAccessStudio(null)).toBe(false);

    const keysFor = (role: UserRole) => getAllowedStudioSections(actor(role)).map((s) => s.key);
    expect(keysFor("reader")).toEqual([]);
    expect(keysFor("contributor")).toEqual(["overview", "posts", "new-post", "media"]);
    expect(keysFor("author")).toEqual(["overview", "posts", "new-post", "media", "analytics"]);
    expect(keysFor("editor")).toEqual(ALL_KEYS.filter((key) => key !== "settings"));
    expect(keysFor("admin")).toEqual([...ALL_KEYS]);

    expect(getAllowedStudioSections(null)).toEqual([]);
    expect(canAccessStudioSection(null, "overview")).toBe(false);
    expect(canAccessStudioSection(actor("reader"), "overview")).toBe(false);
    expect(canAccessStudioSection(actor("contributor"), "overview")).toBe(true);
    expect(canAccessStudioSection(actor("contributor"), "review")).toBe(false);
    expect(canAccessStudioSection(actor("author"), "analytics")).toBe(true);
    expect(canAccessStudioSection(actor("editor"), "settings")).toBe(false);
    expect(canAccessStudioSection(actor("admin"), "settings")).toBe(true);
  });

  it("buildStudioNav chỉ trả mục được phép, đủ nhóm và dữ liệu thuần serialize được", () => {
    expect(buildStudioNav(actor("reader"))).toEqual([]);
    expect(buildStudioNav(null)).toEqual([]);

    const contributor = buildStudioNav(actor("contributor"));
    expect(contributor.map((group) => group.id)).toEqual(["workspace"]);
    expect(contributor[0]?.label).toBe("Không gian làm việc");
    expect(contributor[0]?.items.map((item) => item.key)).toEqual([
      "overview",
      "posts",
      "new-post",
      "media",
    ]);

    const author = buildStudioNav(actor("author"));
    expect(author.map((group) => group.id)).toEqual(["workspace", "operations"]);
    expect(author[1]?.items.map((item) => item.key)).toEqual(["analytics"]);

    const editor = buildStudioNav(actor("editor"));
    expect(editor.map((group) => group.id)).toEqual(["workspace", "editorial", "operations"]);
    expect(editor[1]?.items.map((item) => item.key)).toEqual(["review", "categories", "applications"]);
    expect(editor[2]?.items.map((item) => item.key)).toEqual(["analytics", "newsletter", "members"]);

    const admin = buildStudioNav(actor("admin"));
    expect(admin[2]?.items.map((item) => item.key)).toEqual([
      "analytics",
      "newsletter",
      "members",
      "settings",
    ]);

    for (const role of USER_ROLES) {
      const groups = buildStudioNav(actor(role));
      const items = groups.flatMap((group) => group.items);
      expect(new Set(items.map((item) => item.href)).size, role).toBe(items.length);
      for (const item of items) {
        expect(item.href.startsWith("/studio"), item.key).toBe(true);
        expect(item.label.length, item.key).toBeGreaterThan(1);
        expect(canAccessStudioSection(actor(role), item.key), `${role}:${item.key}`).toBe(true);
      }
      expect(JSON.parse(JSON.stringify(groups)), role).toEqual(groups);
    }
  });

  it("guardStudioSection chặn ở server và chuyển hướng về Tổng quan kèm mã lỗi", () => {
    expect(STUDIO_FORBIDDEN_PATH).toBe("/studio?loi=khong-du-quyen");
    expect(captureRedirect(() => guardStudioSection(actor("contributor"), "overview"))).toBeNull();
    expect(captureRedirect(() => guardStudioSection(actor("contributor"), "posts"))).toBeNull();
    expect(captureRedirect(() => guardStudioSection(actor("author"), "analytics"))).toBeNull();
    expect(captureRedirect(() => guardStudioSection(actor("editor"), "review"))).toBeNull();

    for (const key of ["review", "categories", "applications", "analytics", "newsletter", "members", "settings"] as const) {
      const digest = captureRedirect(() => guardStudioSection(actor("contributor"), key));
      expect(digest, key).toContain(STUDIO_FORBIDDEN_PATH);
    }
    expect(captureRedirect(() => guardStudioSection(actor("author"), "review"))).toContain(
      STUDIO_FORBIDDEN_PATH,
    );
    expect(captureRedirect(() => guardStudioSection(actor("editor"), "settings"))).toContain(
      STUDIO_FORBIDDEN_PATH,
    );
    expect(captureRedirect(() => guardStudioSection(actor("reader"), "overview"))).toContain(
      STUDIO_FORBIDDEN_PATH,
    );
    for (const key of ALL_KEYS) {
      expect(captureRedirect(() => guardStudioSection(actor("admin"), key)), key).toBeNull();
    }
  });

  it("active nav: mục khớp dài nhất thắng, chuẩn hoá dấu / cuối", () => {
    const groups = buildStudioNav(actor("admin"));
    expect(findActiveStudioHref("/studio", groups)).toBe("/studio");
    expect(findActiveStudioHref("/studio/", groups)).toBe("/studio");
    expect(findActiveStudioHref("/studio/bai-viet", groups)).toBe("/studio/bai-viet");
    expect(findActiveStudioHref("/studio/bai-viet/moi", groups)).toBe("/studio/bai-viet/moi");
    expect(findActiveStudioHref("/studio/bai-viet/moi/", groups)).toBe("/studio/bai-viet/moi");
    expect(findActiveStudioHref("/studio/duyet-bai", groups)).toBe("/studio/duyet-bai");
    expect(findActiveStudioHref("/studio/khac", groups)).toBeNull();
    expect(findActiveStudioHref(null, groups)).toBeNull();
    expect(findStudioNavItemByHref(groups, "/studio/bai-viet/moi")?.key).toBe("new-post");
    expect(findStudioNavItemByHref(groups, null)).toBeNull();
    expect(isStudioNavHrefActive("/studio/bai-viet/moi", "/studio/bai-viet")).toBe(true);
    expect(isStudioNavHrefActive("/studio/bai-viet-khac", "/studio/bai-viet")).toBe(false);
    expect(isStudioNavHrefActive("/studio", "/studio/bai-viet")).toBe(false);

    const contributorGroups = buildStudioNav(actor("contributor"));
    expect(findActiveStudioHref("/studio/duyet-bai", contributorGroups)).toBeNull();
  });
});

describe("Mô hình dashboard & thông báo Studio (P3-02)", () => {
  it("buildStudioViewer rút gọn phiên và lấy nhãn vai trò tiếng Việt", () => {
    const viewer = buildStudioViewer({
      email: null,
      profile: { displayName: "Biên Tập A", role: "editor" },
    });
    expect(viewer).toEqual({
      displayName: "Biên Tập A",
      email: null,
      role: "editor",
      roleLabel: "Biên tập viên",
    });
    for (const role of USER_ROLES) {
      expect(ROLE_DASHBOARD_DESCRIPTIONS[role].length, role).toBeGreaterThan(20);
    }
  });

  it("chuẩn hoá announcement + sanitize href nội bộ", () => {
    expect(normalizeStudioAnnouncement(null)).toBeNull();
    expect(normalizeStudioAnnouncement({ text: "   " })).toBeNull();
    expect(normalizeStudioAnnouncement({ text: "Tắt rồi", active: false })).toBeNull();
    expect(normalizeStudioAnnouncement({ text: "Chỉ chữ" })).toEqual({ text: "Chỉ chữ" });
    expect(normalizeStudioAnnouncement({ text: " Có link ", href: "/ban-tin?x=1" })).toEqual({
      text: "Có link",
      href: "/ban-tin?x=1",
    });
    expect(normalizeStudioAnnouncement({ text: "Link xấu", href: "javascript:alert(1)" })).toEqual({
      text: "Link xấu",
    });

    expect(sanitizeStudioHref("/studio/bai-viet")).toBe("/studio/bai-viet");
    expect(sanitizeStudioHref(" /gioi-thieu?x=1 ")).toBe("/gioi-thieu?x=1");
    expect(sanitizeStudioHref("")).toBeUndefined();
    expect(sanitizeStudioHref("studio")).toBeUndefined();
    expect(sanitizeStudioHref("//evil.example")).toBeUndefined();
    expect(sanitizeStudioHref("https://evil.example/x")).toBeUndefined();
    expect(sanitizeStudioHref("javascript:alert(1)")).toBeUndefined();
    expect(sanitizeStudioHref("/\\evil.example")).toBeUndefined();
    expect(sanitizeStudioHref("/ok\nbad")).toBeUndefined();
    expect(sanitizeStudioHref(`/${"a".repeat(600)}`)).toBeUndefined();
    expect(sanitizeStudioHref(123)).toBeUndefined();
  });

  it("chỉ gắn link xem công khai cho bài đã xuất bản, public, slug hợp lệ", () => {
    const base = { slug: "bai-dang", status: "published" as PostStatus, visibility: "public" as const };
    expect(buildRecentPostHref(base)).toBe("/bai-viet/bai-dang");
    expect(buildRecentPostHref({ ...base, status: "draft" })).toBeNull();
    expect(buildRecentPostHref({ ...base, visibility: "unlisted" })).toBeNull();
    expect(buildRecentPostHref({ ...base, visibility: "private" })).toBeNull();
    expect(buildRecentPostHref({ ...base, slug: "Slug-Sai" })).toBeNull();
    expect(buildRecentPostHref({ ...base, slug: "" })).toBeNull();
  });

  it("buildStudioRecentPost định dạng ngày giờ VN, giữ ISO +07:00 và fallback khi thiếu", () => {
    const post = buildStudioRecentPost(
      makeRow({
        status: "published",
        visibility: "public",
        slug: "bai-dang",
        title: "Bài đã đăng",
        categoryName: "  Công nghệ ",
        authorName: "  Tác Giả A ",
      }),
    );
    expect(post.href).toBe("/bai-viet/bai-dang");
    expect(post.categoryName).toBe("Công nghệ");
    expect(post.authorName).toBe("Tác Giả A");
    expect(post.updatedAtLabel.length).toBeGreaterThan(6);
    expect(post.updatedAtIso).toContain("+07:00");

    const broken = buildStudioRecentPost(
      makeRow({
        categoryName: "   ",
        authorName: null,
        updatedAt: new Date("không-hợp-lệ"),
      }),
    );
    expect(broken.categoryName).toBeNull();
    expect(broken.authorName).toBeNull();
    expect(broken.updatedAtLabel).toBe("—");
    expect(broken.updatedAtIso).toBe("");
  });

  it("contributor: thẻ số liệu chỉ trong phạm vi bài của mình, không có thẻ Đã xuất bản", () => {
    const summary = makeSummary({
      counts: { draft: 2, in_review: 1, changes_requested: 1, published: 3 },
      totalPosts: 7,
    });
    const data = buildStudioDashboardData({ actor: actor("contributor"), summary, announcement: null });
    expect(data.role).toBe("contributor");
    expect(data.canCreatePost).toBe(true);
    expect(data.showAuthor).toBe(false);
    expect(data.totalPosts).toBe(7);
    expect(data.stats.map((stat) => stat.id)).toEqual(["draft", "in_review", "changes_requested", "total"]);
    expect(data.stats.map((stat) => stat.value)).toEqual([2, 1, 1, 7]);
    expect(data.stats[2]?.tone).toBe("attention");
    expect(data.stats[3]).toMatchObject({ label: "Tổng bài viết", tone: "neutral" });

    const notifications = data.notifications;
    expect(notifications.map((item) => item.id)).toEqual(["changes-requested", "drafts"]);
    expect(notifications.find((item) => item.id === "changes-requested")).toMatchObject({
      tone: "action",
      href: "/studio/bai-viet",
    });
    expect(notifications.find((item) => item.id === "drafts")).toMatchObject({
      tone: "info",
      href: "/studio/bai-viet",
    });
  });

  it("author: có thẻ Đã xuất bản và lối tắt gồm Phân tích", () => {
    const summary = makeSummary({
      counts: { draft: 0, in_review: 1, changes_requested: 0, published: 4 },
      totalPosts: 5,
    });
    const data = buildStudioDashboardData({ actor: actor("author"), summary, announcement: null });
    expect(data.showAuthor).toBe(false);
    expect(data.stats.map((stat) => stat.id)).toEqual(["draft", "in_review", "changes_requested", "published"]);
    expect(data.stats[3]).toMatchObject({ value: 4, tone: "positive" });
    expect(data.stats[1]?.tone).toBe("neutral");
    expect(data.notifications.map((item) => item.id)).toEqual([]);
    expect(data.shortcuts.map((item) => item.key)).toEqual(["posts", "media", "analytics"]);
  });

  it("editor: thấy số liệu toàn tòa soạn + hàng đợi duyệt, không có lối tắt Cài đặt", () => {
    const summary = makeSummary({
      counts: { draft: 5, in_review: 3, changes_requested: 2, published: 10 },
      totalPosts: 20,
    });
    const data = buildStudioDashboardData({ actor: actor("editor"), summary, announcement: null });
    expect(data.showAuthor).toBe(true);
    expect(data.stats.map((stat) => stat.id)).toEqual([
      "in_review",
      "changes_requested",
      "draft",
      "published",
    ]);
    expect(data.stats.map((stat) => stat.value)).toEqual([3, 2, 5, 10]);
    expect(data.stats[0]?.tone).toBe("attention");
    expect(data.stats[3]?.tone).toBe("positive");
    expect(data.notifications.map((item) => item.id)).toEqual(["review-queue"]);
    expect(data.notifications[0]).toMatchObject({ href: "/studio/duyet-bai", tone: "action" });
    expect(data.shortcuts.map((item) => item.key)).toEqual(["posts", "review", "media", "analytics"]);

    const zeroQueue = buildStudioDashboardData({
      actor: actor("editor"),
      summary: makeSummary({ counts: { draft: 0, in_review: 0, changes_requested: 0, published: 0 } }),
      announcement: null,
    });
    expect(zeroQueue.notifications).toEqual([]);
    expect(zeroQueue.stats[0]?.tone).toBe("neutral");
  });

  it("admin: lối tắt tối đa 4 mục, không gồm Tổng quan / Viết bài mới", () => {
    const shortcuts = buildStudioShortcuts(actor("admin"));
    expect(shortcuts.map((item) => item.key)).toEqual(["posts", "review", "media", "analytics"]);
    expect(shortcuts).toHaveLength(4);
    expect(buildStudioShortcuts(actor("contributor")).map((item) => item.key)).toEqual([
      "posts",
      "media",
    ]);
    expect(buildStudioShortcuts(actor("reader"))).toEqual([]);
  });

  it("thông báo lấy từ announcement thật; active=false hoặc rỗng thì bỏ", () => {
    const summary = makeSummary({ counts: { draft: 1 }, totalPosts: 1 });
    const data = buildStudioDashboardData({
      actor: actor("contributor"),
      summary,
      announcement: { text: "Bảo trì hệ thống lúc 22h.", href: "/gioi-thieu" },
    });
    expect(data.notifications[0]).toEqual({
      id: "announcement",
      tone: "announcement",
      title: "Thông báo từ tòa soạn",
      description: "Bảo trì hệ thống lúc 22h.",
      href: "/gioi-thieu",
      linkLabel: "Xem chi tiết",
    });
    expect(data.notifications.map((item) => item.id)).toEqual(["announcement", "drafts"]);
  });

  it("DB lỗi: mọi thẻ số liệu null (UI hiện —), không bịa thông báo việc cần xử lý", () => {
    const failed = createFailedStudioPostSummary();
    expect(failed).toEqual({ ok: false, counts: {}, recent: [], totalPosts: 0 });

    for (const role of ["contributor", "author", "editor", "admin"] as const) {
      const data = buildStudioDashboardData({
        actor: actor(role),
        summary: failed,
        announcement: { text: "Thông báo vẫn hiện được." },
      });
      expect(data.ok, role).toBe(false);
      expect(data.recentPosts, role).toEqual([]);
      expect(data.stats.every((stat) => stat.value === null), role).toBe(true);
      expect(data.stats.every((stat) => stat.hint === "Chưa tải được số liệu."), role).toBe(true);
      expect(data.stats.every((stat) => stat.tone === "neutral"), role).toBe(true);
      expect(data.notifications.map((item) => item.id), role).toEqual(["announcement"]);
      expect(formatStatValue(data.stats[0]?.value ?? null)).toBe("—");
    }
  });

  it("nhãn trạng thái + tông huy hiệu có màu & chữ, không thiếu trạng thái nào", () => {
    const statuses = Object.keys(POST_STATUS_LABELS) as PostStatus[];
    expect(statuses).toHaveLength(6);
    for (const status of statuses) {
      expect(isPostStatus(status), status).toBe(true);
      expect(STATUS_BADGE_TONE[status], status).toBeTruthy();
      expect(POST_STATUS_LABELS[status].length, status).toBeGreaterThan(2);
    }
    expect(isPostStatus("published ")).toBe(false);
    expect(isPostStatus("unknown")).toBe(false);
    expect(isPostStatus(null)).toBe(false);
    expect(isPostVisibility("public")).toBe(true);
    expect(isPostVisibility("secret")).toBe(false);
    expect(isPostVisibility(2)).toBe(false);

    expect(STATUS_BADGE_TONE).toEqual({
      draft: "neutral",
      in_review: "pending",
      changes_requested: "attention",
      scheduled: "pending",
      published: "positive",
      archived: "muted",
    });

    const html = renderToStaticMarkup(<StatusBadge status="scheduled" />);
    expect(html).toContain("Đã lên lịch");
    expect(html).toContain('data-tone="pending"');
    expect(html).toContain('data-status="scheduled"');
    expect(html).toContain("studio-status-badge");

    expect(formatStatValue(0)).toBe("0");
    expect(formatStatValue(1234)).toMatch(/^1[.,]234$/);
    expect(formatStatValue(null)).toBe("—");
  });
});

describe("Render dashboard & placeholder Studio (SSR)", () => {
  const noopSignOut = async (): Promise<void> => {};

  it("contributor: bảng không có cột tác giả, không lộ lối tắt ngoài quyền", () => {
    const data = makeData("contributor", {
      summary: {
        counts: { draft: 1, published: 1 },
        totalPosts: 2,
        recent: [
          makeRow({ status: "draft", visibility: "private", title: "Bản nháp của tôi" }),
          makeRow({
            id: "post-2",
            slug: "bai-dang",
            title: "Bài đã đăng",
            status: "published",
            visibility: "public",
          }),
        ],
      },
    });
    const html = renderToStaticMarkup(
      <StudioDashboardView
        data={data}
        viewer={makeViewer("contributor")}
        signOut={noopSignOut}
      />,
    );
    expect(html.match(/<main\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('id="main-content"');
    expect(html).toContain("Xin chào, Bạn Cộng Tác");
    expect(html).toContain(ROLE_DASHBOARD_DESCRIPTIONS.contributor);
    expect(html).toContain("Cộng tác viên");
    expect(html).toContain("Bài viết gần đây của bạn");
    expect(html).not.toContain("Bài viết gần đây trong tòa soạn");
    expect(html).not.toContain("<th scope=\"col\">Tác giả</th>");
    expect(html).toContain("Bản nháp");
    expect(html).toContain("Đã xuất bản");
    expect(html).toContain("studio-status-badge");
    expect(html).toContain('href="/bai-viet/bai-dang"');
    expect(html).toContain("<time");
    expect(html).toContain("Bản nháp của tôi");
    expect(html).not.toContain("Duyệt bài");
    expect(html).not.toContain("Cài đặt");
    expect(html).not.toContain("matchi-scene");
  });

  it("editor: thấy cột tác giả, hàng đợi duyệt và thông báo tòa soạn", () => {
    const data = makeData("editor", {
      summary: {
        counts: { in_review: 2, draft: 1 },
        totalPosts: 3,
        recent: [
          makeRow({ id: "p-ed", title: "Bài chờ duyệt", status: "in_review", authorName: "Tác Giả B" }),
        ],
      },
      announcement: { text: "Họp tòa soạn chiều nay." },
    });
    const html = renderToStaticMarkup(
      <StudioDashboardView data={data} viewer={makeViewer("editor")} signOut={noopSignOut} />,
    );
    expect(html).toContain("Bài viết gần đây trong tòa soạn");
    expect(html).toContain("Tác giả");
    expect(html).toContain("Tác Giả B");
    expect(html).toContain("2 bài đang chờ duyệt");
    expect(html).toContain('href="/studio/duyet-bai"');
    expect(html).toContain("Họp tòa soạn chiều nay.");
    expect(html).toContain("Xem bài viết");
    expect(html).not.toContain("Cài đặt");
    expect(html).toContain("Chờ duyệt");
  });

  it("trạng thái rỗng: Matchi scene + CTA viết bài đầu tiên; không có màn hình trắng", () => {
    const data = makeData("contributor", { summary: { ok: true, counts: {}, recent: [], totalPosts: 0 } });
    const html = renderToStaticMarkup(
      <StudioDashboardView data={data} viewer={makeViewer("contributor")} signOut={noopSignOut} />,
    );
    expect(html).toContain("Chưa có bài viết nào");
    expect(html).toContain("matchi-scene-search-empty.svg");
    expect(html).toContain("Viết bài đầu tiên");
    expect(html).toContain('href="/studio/bai-viet/moi"');
    expect(html).toContain("Tổng 0 bài trong phạm vi quyền của bạn.");
  });

  it("DB lỗi: thẻ hiện —, nói rõ chưa tải được, không hiện empty state giả", () => {
    const data = makeData("author", { summary: createFailedStudioPostSummary() });
    const html = renderToStaticMarkup(
      <StudioDashboardView data={data} viewer={makeViewer("author")} signOut={noopSignOut} />,
    );
    expect(html).toContain("Chưa tải được số liệu bài viết từ cơ sở dữ liệu");
    expect(html).toContain("Chưa tải được dữ liệu bài viết nên thông báo việc cần xử lý tạm ẩn.");
    expect(html).toContain("Chưa tải được danh sách bài viết gần đây.");
    expect(html).toContain("—");
    expect(html).toContain("Chưa tải được số liệu.");
    expect(html).not.toContain("matchi-scene");
    expect(html).not.toContain("Chưa có bài viết nào");
    expect(html).not.toContain("Tổng 0 bài");
  });

  it("cờ ?loi=khong-du-quyen hiện thông báo không đủ quyền", () => {
    const data = makeData("contributor");
    const html = renderToStaticMarkup(
      <StudioDashboardView
        data={data}
        viewer={makeViewer("contributor")}
        signOut={noopSignOut}
        forbiddenNotice
      />,
    );
    expect(html).toContain("Bạn không đủ quyền truy cập mục vừa chọn");
  });

  it("placeholder view: một h1, nêu phase + ghi chú thật, không bịa chức năng", () => {
    const section = requireStudioSection("review");
    const html = renderToStaticMarkup(
      <StudioPlaceholderView section={section} viewer={makeViewer("editor")} />,
    );
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('id="main-content"');
    expect(html).toContain("Duyệt bài");
    expect(html).toContain("Đang hoàn thiện");
    expect(html).toContain("P3-07");
    expect(html).toContain(section.placeholderNote);
    expect(html).toContain("Biên tập viên");
    expect(html).toContain('href="/studio"');
    expect(html).not.toContain("matchi-scene");
    expect(html.toLowerCase()).not.toContain("lorem ipsum");
  });
});

describe("Route placeholder Studio & shell — hợp đồng file (P3-02)", () => {
  const ROUTES: ReadonlyArray<{
    key: StudioSectionKey;
    dir: string;
    file: string;
  }> = [
    { key: "posts", dir: "bai-viet", file: "bai-viet/page.tsx" },
    { key: "new-post", dir: "bai-viet/moi", file: "bai-viet/moi/page.tsx" },
    { key: "media", dir: "media", file: "media/page.tsx" },
    { key: "review", dir: "duyet-bai", file: "duyet-bai/page.tsx" },
    { key: "categories", dir: "chuyen-muc", file: "chuyen-muc/page.tsx" },
    { key: "applications", dir: "don-cong-tac", file: "don-cong-tac/page.tsx" },
    { key: "analytics", dir: "phan-tich", file: "phan-tich/page.tsx" },
    { key: "newsletter", dir: "ban-tin", file: "ban-tin/page.tsx" },
    { key: "members", dir: "thanh-vien", file: "thanh-vien/page.tsx" },
    { key: "settings", dir: "cai-dat", file: "cai-dat/page.tsx" },
  ];

  it("đủ 10 route placeholder: force-dynamic, metadata noindex, guard server 2 lớp", async () => {
    for (const route of ROUTES) {
      const modulePath = `@/app/studio/${route.dir}/page`;
      vi.resetModules();
      const pageModule = (await import(modulePath)) as {
        dynamic?: string;
        generateMetadata?: () => { title?: unknown; robots?: unknown; description?: unknown };
        default?: unknown;
      };
      expect(pageModule.dynamic, route.key).toBe("force-dynamic");
      expect(typeof pageModule.default, route.key).toBe("function");
      const meta = pageModule.generateMetadata?.();
      const section = requireStudioSection(route.key);
      expect(meta?.title, route.key).toBe(`${section.label} · Studio`);
      expect(meta?.robots, route.key).toMatchObject({ index: false, follow: false });
      expect(typeof meta?.description, route.key).toBe("string");
      expect(section.plannedPhase.length, route.key).toBeGreaterThan(2);
      expect(section.placeholderNote.length, route.key).toBeGreaterThan(40);

      const source = read("src", "app", "studio", ...route.file.split("/"));
      expect(source, route.key).toContain("await requireStudioUser()");
      expect(source, route.key).toContain(`requireStudioSection("${route.key}")`);
      expect(source, route.key).toContain("guardStudioSection(toAuthActor(user), section.key)");
      expect(source, route.key).toContain("StudioPlaceholderView");
      expect(source, route.key).not.toContain('"use client"');
      expect(source, route.key).not.toContain("getSession(");
      expect(source, route.key).not.toContain("searchParams");
    }
  });

  it("layout shell: guard + sidebar lọc nav + mobile bar; không đọc searchParams/cookie/header", () => {
    const layout = read("src", "app", "studio", "layout.tsx");
    expect(layout).toContain("requireStudioUser(STUDIO_HOME_PATH)");
    expect(layout).toContain("buildStudioNav(actor)");
    expect(layout).toContain("buildStudioViewer(user)");
    expect(layout).toContain("<StudioSidebar");
    expect(layout).toContain("<StudioMobileBar");
    expect(layout).toContain('can(actor, "post:create")');
    expect(layout).not.toContain("searchParams");
    expect(layout).not.toContain("cookies(");
    expect(layout).not.toContain("headers(");
    expect(layout).not.toContain("getSession(");
    expect(layout).not.toContain('"use client"');

    const sidebar = read("src", "components", "studio", "studio-sidebar.tsx");
    expect(sidebar).toContain('variant="sidebar"');
    expect(sidebar).toContain("on-inverse");
    expect(sidebar).toContain("hidden");
    expect(sidebar).toContain("md:flex");
    expect(sidebar).toContain("signOutAction");
    expect(sidebar).toContain("studio-sidebar-detail");
    expect(sidebar).not.toContain('"use client"');

    const mobileBar = read("src", "components", "studio", "studio-mobile-bar.tsx");
    expect(mobileBar).toContain('"use client"');
    expect(mobileBar.startsWith('"use client";')).toBe(true);
    expect(mobileBar).toContain("next/dynamic");
    expect(mobileBar).toContain("ssr: false");
    expect(mobileBar).toContain('aria-haspopup="dialog"');
    expect(mobileBar).toContain("quickCreateHref");
    expect(mobileBar).not.toMatch(/from\s+["']@\/db/);

    const drawer = read("src", "components", "studio", "studio-drawer.tsx");
    expect(drawer.startsWith('"use client";')).toBe(true);
    expect(drawer).toContain('side="left"');
    expect(drawer).toContain("SheetContent");
    expect(drawer).toContain("onNavigate");
    expect(drawer).not.toContain("signOutAction");

    const navList = read("src", "components", "studio", "studio-nav-list.tsx");
    expect(navList.startsWith('"use client";')).toBe(true);
    expect(navList).toContain("usePathname()");
    expect(navList).toContain('aria-current={active ? "page" : undefined}');
    expect(navList).toContain("aria-label={item.label}");
    expect(navList).toContain("findActiveStudioHref(pathname, groups)");
  });

  it("CSS Studio: token thuần, có reduced-motion, không hard-code màu/thời lượng", () => {
    const css = read("src", "styles", "studio.css");
    const globals = read("src", "app", "globals.css");
    expect(globals).toContain('@import "../styles/studio.css";');
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("transition: none !important;");
    expect(css).toContain(".studio-shell");
    expect(css).toContain(".studio-status-badge");
    expect(css).toContain(".studio-table-scroll");
    expect(css).toContain("prefers-reduced-motion");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\brgba?\(/);
    expect(css).not.toMatch(/\bhsla?\(/);
    expect(css).not.toMatch(/\b\d+(?:\.\d+)?m?s\b/);
    expect(css).not.toMatch(/\.\.\/|https?:\/\//);
  });

  it("component Studio không hard-code màu, không gọi new Date(), không gọi getSession", () => {
    const files = [
      "studio-icon.tsx",
      "status-badge.tsx",
      "stat-card.tsx",
      "post-table.tsx",
      "notification-panel.tsx",
      "studio-nav-list.tsx",
      "studio-sidebar.tsx",
      "studio-drawer.tsx",
      "studio-mobile-bar.tsx",
    ];
    for (const file of files) {
      const source = read("src", "components", "studio", file);
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source, file).not.toMatch(/\brgba?\(|\bhsla?\(/);
      expect(source, file).not.toContain("new Date(");
      expect(source, file).not.toContain("getSession(");
    }
    const featureFiles = ["model.ts", "dashboard-view.tsx", "placeholder-view.tsx", "nav-active.ts", "sections.ts", "guard.ts"];
    for (const file of featureFiles) {
      const source = read("src", "features", "studio", file);
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source, file).not.toContain("new Date(");
      expect(source, file).not.toContain("getSession(");
    }
  });

  it("metadata Studio luôn noindex, nofollow", () => {
    const meta = buildStudioPageMetadata("Bài viết");
    expect(meta.title).toBe("Bài viết · Studio");
    expect(meta.robots).toEqual({ index: false, follow: false });
    expect(typeof meta.description).toBe("string");
    expect(String(meta.description).length).toBeGreaterThan(20);
  });
});

describe("Trang /studio nối guard + query + view (mock session/queries)", () => {
  it("gọi summary rồi announcement tuần tự, truyền cờ ?loi=khong-du-quyen vào view", async () => {
    vi.resetModules();
    const calls: string[] = [];
    const user = {
      id: "u-ctv",
      email: "ctv@matchanews.example",
      profile: {
        id: "u-ctv",
        role: "contributor" as const,
        username: "ctv_mau",
        displayName: "Cộng Tác Viên Mẫu",
        slug: "ctv-mau",
      },
    };
    vi.doMock("@/features/auth/session", () => ({
      requireStudioUser: async () => user,
      toAuthActor: (value: typeof user) => ({ id: value.id, role: value.profile.role }),
    }));
    vi.doMock("@/features/auth/actions", () => ({
      signOutAction: async () => {},
    }));
    vi.doMock("@/features/studio/queries", () => ({
      getStudioPostSummary: async (actorArg: AuthActor) => {
        calls.push(`summary:${actorArg.id}:${actorArg.role}`);
        return {
          ok: true,
          counts: { draft: 2 },
          totalPosts: 2,
          recent: [makeRow({ title: "Bài nháp thật" })],
        };
      },
      getStudioAnnouncement: async () => {
        calls.push("announcement");
        return { text: "Thông báo thật từ cài đặt site." };
      },
    }));

    const page = await import("@/app/studio/page");
    const element = await page.default({
      searchParams: Promise.resolve({ loi: "khong-du-quyen" }),
    });
    const html = renderToStaticMarkup(element);
    expect(calls).toEqual(["summary:u-ctv:contributor", "announcement"]);
    expect(html).toContain("Xin chào, Cộng Tác Viên Mẫu");
    expect(html).toContain("Bài nháp thật");
    expect(html).toContain("Thông báo thật từ cài đặt site.");
    expect(html).toContain("Bạn không đủ quyền truy cập mục vừa chọn");
    expect(html).toContain("Cộng tác viên");
    expect(html).not.toContain("Duyệt bài");
  });

  it("không có ?loi: không hiện thông báo không đủ quyền", async () => {
    vi.resetModules();
    const user = {
      id: "u-ed",
      email: null,
      profile: {
        id: "u-ed",
        role: "editor" as const,
        username: "bien_tap_mau",
        displayName: "Biên Tập Mẫu",
        slug: "bien-tap-mau",
      },
    };
    vi.doMock("@/features/auth/session", () => ({
      requireStudioUser: async () => user,
      toAuthActor: (value: typeof user) => ({ id: value.id, role: value.profile.role }),
    }));
    vi.doMock("@/features/auth/actions", () => ({ signOutAction: async () => {} }));
    vi.doMock("@/features/studio/queries", () => ({
      getStudioPostSummary: async () => createFailedStudioPostSummary(),
      getStudioAnnouncement: async () => null,
    }));
    const page = await import("@/app/studio/page");
    const element = await page.default({ searchParams: Promise.resolve({}) });
    const html = renderToStaticMarkup(element);
    expect(html).toContain("Biên Tập Mẫu");
    expect(html).toContain("Chưa tải được số liệu bài viết từ cơ sở dữ liệu");
    expect(html).not.toContain("không đủ quyền");
  });
});
