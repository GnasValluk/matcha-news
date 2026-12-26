import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

interface ProfileRow {
  id: string;
  role: unknown;
  username: string;
  displayName: string;
  slug: string;
}

interface SupabaseUser {
  id: string;
  email?: string | null;
}

const state = vi.hoisted(() => ({
  client: null as null | {
    auth: {
      getUser: () => Promise<{
        data: { user: SupabaseUser | null };
        error: { message: string } | null;
      }>;
    };
  },
  clientError: null as Error | null,
  rows: [] as ProfileRow[],
  dbError: null as Error | null,
  redirects: [] as string[],
  logs: [] as unknown[][],
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => {
    if (state.clientError) throw state.clientError;
    return state.client;
  },
}));

vi.mock("@/db", () => ({
  getDb: () => {
    if (state.dbError) throw state.dbError;
    return {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => state.rows,
          }),
        }),
      }),
    };
  },
}));

vi.mock("next/navigation", () => ({
  redirect: (target: string) => {
    state.redirects.push(target);
    const error = new Error(`NEXT_REDIRECT:${target}`);
    (error as { digest?: string }).digest = `NEXT_REDIRECT;replace;${target};307;`;
    throw error;
  },
}));

import {
  buildAuthProfile,
  getAuthenticatedUser,
  requireStudioUser,
  requireUser,
  toAuthActor,
} from "@/features/auth/session";

const USER_ID = "11111111-1111-4111-8111-111111111111";

function profileRow(overrides: Partial<ProfileRow> = {}): ProfileRow {
  return {
    id: USER_ID,
    role: "contributor",
    username: "user_111111111111",
    displayName: "Bạn cộng tác",
    slug: "ban-doc-11111111",
    ...overrides,
  };
}

function makeClient(user: SupabaseUser | null, error: { message: string } | null = null) {
  return {
    auth: {
      getUser: async () => ({ data: { user }, error }),
    },
  };
}

function redirectTarget(error: unknown): string | null {
  const digest = (error as { digest?: string } | null)?.digest;
  if (typeof digest !== "string" || !digest.startsWith("NEXT_REDIRECT;")) return null;
  return state.redirects[state.redirects.length - 1] ?? null;
}

describe("phiên + hồ sơ đã xác thực (P3-01)", () => {
  beforeEach(() => {
    state.client = null;
    state.clientError = null;
    state.rows = [];
    state.dbError = null;
    state.redirects = [];
    state.logs = [];
    vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      state.logs.push(args);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("buildAuthProfile chỉ nhận 5 role hợp lệ và map đủ trường", () => {
    const profile = buildAuthProfile(profileRow({ role: "editor" }));
    expect(profile).toEqual({
      id: USER_ID,
      role: "editor",
      username: "user_111111111111",
      displayName: "Bạn cộng tác",
      slug: "ban-doc-11111111",
    });
    for (const invalid of ["owner", "Admin", "", null, undefined, 1, {}]) {
      expect(buildAuthProfile(profileRow({ role: invalid }))).toBeNull();
    }
    expect(toAuthActor({ id: USER_ID, profile: profile! })).toEqual({
      id: USER_ID,
      role: "editor",
    });
  });

  it("thiếu env Supabase (client null) → fail closed trả null", async () => {
    state.client = null;
    expect(await getAuthenticatedUser()).toBeNull();
    expect(state.logs).toEqual([]);
  });

  it("lỗi khi tạo client Supabase → trả null, chỉ log tên lỗi", async () => {
    state.clientError = new Error("secret supabase url/key");
    expect(await getAuthenticatedUser()).toBeNull();
    expect(state.logs).toEqual([["auth.session_error", "Error"]]);
    expect(JSON.stringify(state.logs)).not.toContain("secret");
  });

  it("getUser lỗi hoặc không có user → trả null, không đọc DB", async () => {
    state.rows = [profileRow()];
    state.client = makeClient(null, { message: "JWT expired" });
    expect(await getAuthenticatedUser()).toBeNull();

    state.client = makeClient(null);
    expect(await getAuthenticatedUser()).toBeNull();
    expect(state.logs).toEqual([]);
  });

  it("chưa có hồ sơ profiles hoặc role không hợp lệ → trả null (không tự đoán role)", async () => {
    state.client = makeClient({ id: USER_ID, email: "ban@vidu.vn" });

    state.rows = [];
    expect(await getAuthenticatedUser()).toBeNull();

    state.rows = [profileRow({ role: "superadmin" })];
    expect(await getAuthenticatedUser()).toBeNull();
  });

  it("DB lỗi → fail closed trả null, chỉ log tên lỗi", async () => {
    state.client = makeClient({ id: USER_ID, email: "ban@vidu.vn" });
    state.dbError = new Error("connection details with secrets");
    expect(await getAuthenticatedUser()).toBeNull();
    expect(state.logs).toEqual([["auth.session_error", "Error"]]);
    expect(JSON.stringify(state.logs)).not.toContain("secrets");
  });

  it("phiên hợp lệ + hồ sơ hợp lệ → trả user kèm profile đọc từ DB", async () => {
    state.client = makeClient({ id: USER_ID, email: "ban@vidu.vn" });
    state.rows = [profileRow({ role: "author" })];
    const user = await getAuthenticatedUser();
    expect(user).toEqual({
      id: USER_ID,
      email: "ban@vidu.vn",
      profile: {
        id: USER_ID,
        role: "author",
        username: "user_111111111111",
        displayName: "Bạn cộng tác",
        slug: "ban-doc-11111111",
      },
    });
  });

  it("requireUser: chưa đăng nhập → redirect /dang-nhap giữ next; đã đăng nhập trả user", async () => {
    state.client = makeClient(null);
    await expect(requireUser()).rejects.toSatisfy((error: unknown) => {
      return redirectTarget(error) === "/dang-nhap?next=%2Fstudio";
    });

    await expect(requireUser("/studio/bai-viet?tab=nhap")).rejects.toSatisfy((error: unknown) => {
      return (
        redirectTarget(error) ===
        "/dang-nhap?next=%2Fstudio%2Fbai-viet%3Ftab%3Dnhap"
      );
    });

    state.client = makeClient({ id: USER_ID, email: "ban@vidu.vn" });
    state.rows = [profileRow({ role: "reader" })];
    const user = await requireUser();
    expect(user.id).toBe(USER_ID);
    expect(user.profile.role).toBe("reader");
  });

  it("requireStudioUser: chưa đăng nhập → login; reader → thông báo không đủ quyền; contributor trở lên vào được", async () => {
    state.client = makeClient(null);
    await expect(requireStudioUser()).rejects.toSatisfy(
      (error: unknown) => redirectTarget(error) === "/dang-nhap?next=%2Fstudio",
    );

    state.client = makeClient({ id: USER_ID, email: "ban@vidu.vn" });
    state.rows = [profileRow({ role: "reader" })];
    await expect(requireStudioUser()).rejects.toSatisfy(
      (error: unknown) =>
        redirectTarget(error) === "/dang-nhap?next=%2Fstudio&loi=khong-du-quyen",
    );

    for (const role of ["contributor", "author", "editor", "admin"] as const) {
      state.rows = [profileRow({ role })];
      const user = await requireStudioUser();
      expect(user.profile.role).toBe(role);
    }
  });

  it("session.ts dùng auth.getUser() (không getSession) và không bao giờ tin role từ cookie/header/form", () => {
    const source = readFileSync(
      path.join(process.cwd(), "src", "features", "auth", "session.ts"),
      "utf8",
    );
    expect(source).toContain("supabase.auth.getUser()");
    expect(source).not.toContain("getSession(");
    expect(source).not.toContain("cookies()");
    expect(source).not.toContain("searchParams");
    expect(source).not.toContain("formData");
    expect(source).not.toContain("headers()");
  });
});
