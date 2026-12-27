import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/features/auth/permissions";

interface DbState {
  selects: number;
  countWhere: number;
  countGroupBy: number;
  recentJoin: number;
  recentWhere: number;
  recentOrderBy: number;
  recentLimit: number | null;
  announcementWhere: number;
}

interface SetupOptions {
  countRows?: unknown[];
  recentRows?: unknown[];
  announcementRows?: unknown[];
  failAt?: "count" | "recent" | "announcement";
}

function setupDb(options: SetupOptions = {}) {
  const state: DbState = {
    selects: 0,
    countWhere: 0,
    countGroupBy: 0,
    recentJoin: 0,
    recentWhere: 0,
    recentOrderBy: 0,
    recentLimit: null,
    announcementWhere: 0,
  };
  const secretError = () => new Error("postgres://user:secret@example.invalid/db");

  const countChain = {
    from: () => countChain,
    where: () => {
      state.countWhere += 1;
      return countChain;
    },
    groupBy: async () => {
      state.countGroupBy += 1;
      if (options.failAt === "count") throw secretError();
      return options.countRows ?? [];
    },
  };

  const recentChain = {
    from: () => recentChain,
    innerJoin: () => {
      state.recentJoin += 1;
      return recentChain;
    },
    leftJoin: () => {
      state.recentJoin += 1;
      return recentChain;
    },
    where: () => {
      state.recentWhere += 1;
      return recentChain;
    },
    orderBy: () => {
      state.recentOrderBy += 1;
      return recentChain;
    },
    limit: async (limit: number) => {
      state.recentLimit = limit;
      if (options.failAt === "recent") throw secretError();
      return options.recentRows ?? [];
    },
  };

  const announcementChain = {
    from: () => announcementChain,
    where: () => {
      state.announcementWhere += 1;
      return announcementChain;
    },
    limit: async () => {
      if (options.failAt === "announcement") throw secretError();
      return options.announcementRows ?? [];
    },
  };

  vi.doMock("@/db", () => ({
    getDb: () => ({
      // Định tuyến theo cột được select để test gọi loader độc lập không phụ thuộc thứ tự.
      select: (fields?: Record<string, unknown>) => {
        state.selects += 1;
        const keys = fields ? Object.keys(fields) : [];
        if (keys.includes("announcement")) return announcementChain;
        if (keys.includes("total")) return countChain;
        return recentChain;
      },
    }),
  }));
  return state;
}

const actor = (role: AuthActor["role"], id = "user-1"): AuthActor => ({ id, role });
const UPDATED_AT = new Date("2026-12-20T03:30:00.000Z");

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/db");
  vi.restoreAllMocks();
});

describe("Studio queries — phạm vi quyền, lọc dữ liệu thô & fallback an toàn (P3-02)", () => {
  it("getDb lỗi: summary ok:false, announcement null, chỉ log tên lỗi không lộ chuỗi kết nối", async () => {
    vi.resetModules();
    vi.doMock("@/db", () => ({
      getDb: () => {
        throw new Error("postgres://user:secret@example.invalid/db");
      },
    }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const queries = await import("@/features/studio/queries");

    const summary = await queries.getStudioPostSummary(actor("contributor"));
    expect(summary).toEqual({ ok: false, counts: {}, recent: [], totalPosts: 0 });
    expect(await queries.getStudioAnnouncement()).toBeNull();

    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] post summary unavailable (Error)");
    expect(logged).toContain("[studio] announcement unavailable (Error)");
    expect(logged).not.toContain("secret");
    expect(logged).not.toContain("postgres://");
    expect(logged).not.toContain("example.invalid");
  });

  it("contributor: lọc author_id ở cả count lẫn recent, gộp count hợp lệ, bỏ row lạ", async () => {
    vi.resetModules();
    const state = setupDb({
      countRows: [
        { status: "draft", total: 2 },
        { status: "in_review", total: 1 },
        { status: "khong-hop-le", total: 9 },
        { status: "draft", total: 1 },
        { status: "published", total: -3 },
      ],
      recentRows: [
        {
          id: "p-1",
          slug: "bai-nhap",
          title: "Bài nháp",
          status: "draft",
          visibility: "private",
          noindex: false,
          authorId: "user-1",
          authorName: "Cộng Tác Viên",
          categoryName: "Công nghệ",
          updatedAt: UPDATED_AT,
        },
        {
          id: "p-2",
          slug: "bai-dang",
          title: "Bài đã đăng",
          status: "published",
          visibility: "public",
          noindex: true,
          authorId: "user-1",
          authorName: null,
          categoryName: null,
          updatedAt: UPDATED_AT,
        },
        {
          id: "p-3",
          slug: "bai-la",
          title: "Bài trạng thái lạ",
          status: "bogus",
          visibility: "public",
          noindex: false,
          authorId: "user-1",
          authorName: "X",
          categoryName: "X",
          updatedAt: UPDATED_AT,
        },
        {
          id: "p-4",
          slug: "bai-an",
          title: "Bài visibility lạ",
          status: "draft",
          visibility: "secret",
          noindex: false,
          authorId: "user-1",
          authorName: "X",
          categoryName: "X",
          updatedAt: UPDATED_AT,
        },
      ],
    });
    const queries = await import("@/features/studio/queries");

    const summary = await queries.getStudioPostSummary(actor("contributor"));
    expect(summary.ok).toBe(true);
    expect(summary.counts).toEqual({ draft: 3, in_review: 1 });
    expect(summary.totalPosts).toBe(4);
    expect(summary.recent.map((row) => row.id)).toEqual(["p-1", "p-2"]);
    expect(summary.recent[1]).toMatchObject({
      slug: "bai-dang",
      status: "published",
      visibility: "public",
      noindex: true,
      authorName: null,
      categoryName: null,
    });
    expect(summary.recent[0]?.updatedAt).toBe(UPDATED_AT);

    expect(state.selects).toBe(2);
    expect(state.countGroupBy).toBe(1);
    expect(state.recentJoin).toBe(2);
    expect(state.recentOrderBy).toBe(1);
    expect(state.recentLimit).toBe(queries.STUDIO_RECENT_POSTS_LIMIT);
    expect(queries.STUDIO_RECENT_POSTS_LIMIT).toBe(8);
  });

  it("editor/admin: không lọc author_id để thấy toàn bộ bài viết trong tòa soạn", async () => {
    vi.resetModules();
    const state = setupDb({
      countRows: [{ status: "in_review", total: 3 }],
      recentRows: [
        {
          id: "p-9",
          slug: "bai-cho-duyet",
          title: "Bài chờ duyệt",
          status: "in_review",
          visibility: "public",
          noindex: false,
          authorId: "user-khac",
          authorName: "Tác Giả Khác",
          categoryName: "Đời sống",
          updatedAt: UPDATED_AT,
        },
      ],
    });
    const queries = await import("@/features/studio/queries");
    const summary = await queries.getStudioPostSummary(actor("editor", "u-editor"));
    expect(summary.ok).toBe(true);
    expect(summary.counts).toEqual({ in_review: 3 });
    expect(summary.recent).toHaveLength(1);
    expect(summary.recent[0]?.authorId).toBe("user-khac");
    expect(state.countWhere).toBe(0);
    expect(state.recentWhere).toBe(0);
    expect(state.recentLimit).toBe(8);
  });

  it("author: cũng bị lọc theo author_id (chỉ own)", async () => {
    vi.resetModules();
    const state = setupDb({ countRows: [], recentRows: [] });
    const queries = await import("@/features/studio/queries");
    const summary = await queries.getStudioPostSummary(actor("author"));
    expect(summary).toEqual({ ok: true, counts: {}, recent: [], totalPosts: 0 });
    expect(state.countWhere).toBe(1);
    expect(state.recentWhere).toBe(1);
  });

  it("announcement: đọc site_settings id=1, chuẩn hoá link nội bộ và tôn trọng active=false", async () => {
    vi.resetModules();
    let state = setupDb({
      announcementRows: [{ announcement: { text: "Bảo trì tối nay", href: "/gioi-thieu" } }],
    });
    let queries = await import("@/features/studio/queries");
    expect(await queries.getStudioAnnouncement()).toEqual({
      text: "Bảo trì tối nay",
      href: "/gioi-thieu",
    });
    expect(state.announcementWhere).toBe(1);

    vi.resetModules();
    state = setupDb({ announcementRows: [{ announcement: { text: "Đã tắt", active: false } }] });
    queries = await import("@/features/studio/queries");
    expect(await queries.getStudioAnnouncement()).toBeNull();

    vi.resetModules();
    state = setupDb({ announcementRows: [{ announcement: { text: "Link độc", href: "//evil.example" } }] });
    queries = await import("@/features/studio/queries");
    expect(await queries.getStudioAnnouncement()).toEqual({ text: "Link độc" });
  });

  it("lỗi riêng từng truy vấn: summary fallback ok:false, announcement null, chỉ log tên lỗi", async () => {
    for (const failAt of ["count", "recent"] as const) {
      vi.resetModules();
      setupDb({ failAt });
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const queries = await import("@/features/studio/queries");
      const summary = await queries.getStudioPostSummary(actor("editor"));
      expect(summary, failAt).toEqual({ ok: false, counts: {}, recent: [], totalPosts: 0 });
      const logged = errorSpy.mock.calls.flat().join(" ");
      expect(logged, failAt).toContain("[studio] post summary unavailable (Error)");
      expect(logged, failAt).not.toContain("secret");
      expect(logged, failAt).not.toContain("postgres://");
      vi.restoreAllMocks();
    }

    vi.resetModules();
    setupDb({ failAt: "announcement" });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const queries = await import("@/features/studio/queries");
    expect(await queries.getStudioAnnouncement()).toBeNull();
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("[studio] announcement unavailable (Error)");
    expect(logged).not.toContain("secret");
  });
});
