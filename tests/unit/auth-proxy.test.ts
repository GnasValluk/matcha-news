import { readFileSync } from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

interface SupabaseMockOptions {
  cookieOptions?: Record<string, unknown>;
  cookies?: {
    getAll?: () => Array<{ name: string; value: string }>;
    setAll?: (
      cookies: Array<{ name: string; value: string; options: Record<string, unknown> }>,
      headers: Record<string, string>,
    ) => void;
  };
}

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  authError: null as { message: string } | null,
  role: null as unknown,
  profileError: null as { message: string } | null,
  throwOnCreate: false,
  createCalls: 0,
  lastOptions: null as SupabaseMockOptions | null,
  emitCookie: false,
  getAllResult: [] as Array<{ name: string; value: string }>,
  logs: [] as unknown[][],
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: (
    _url: string,
    _key: string,
    options: SupabaseMockOptions,
  ) => {
    state.createCalls += 1;
    state.lastOptions = options;
    if (state.throwOnCreate) throw new Error("create client failed with secret");
    if (state.emitCookie) {
      options.cookies?.setAll?.(
        [{ name: "sb-test-auth-token", value: "abc.def", options: {} }],
        {
          "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
          "x-auth-test": "1",
        },
      );
    }
    return {
      auth: {
        getUser: async () => ({ data: { user: state.user }, error: state.authError }),
      },
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: state.profileError ? null : { role: state.role },
              error: state.profileError,
            }),
          }),
        }),
      }),
    };
  },
}));

import { clearSeoRedirectCache } from "@/lib/seo/redirects";
import { proxy } from "@/proxy";

const ORIGIN = "https://matchanews.example";

function req(pathname: string): NextRequest {
  return new NextRequest(`${ORIGIN}${pathname}`);
}

function redirectParams(response: Response): { pathname: string; next: string | null; loi: string | null } {
  const location = response.headers.get("location");
  expect(location, "thiếu Location header").toBeTruthy();
  const url = new URL(location!);
  return {
    pathname: url.pathname,
    next: url.searchParams.get("next"),
    loi: url.searchParams.get("loi"),
  };
}

describe("proxy guard /studio/* + rewrite taxonomy (P3-01)", () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const originalAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const originalServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  beforeEach(() => {
    clearSeoRedirectCache();
    process.env.NEXT_PUBLIC_SITE_URL = ORIGIN;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test_key";
    state.user = null;
    state.authError = null;
    state.role = null;
    state.profileError = null;
    state.throwOnCreate = false;
    state.createCalls = 0;
    state.lastOptions = null;
    state.emitCookie = false;
    state.getAllResult = [];
    state.logs = [];
    vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      state.logs.push(args);
    });
  });

  afterEach(() => {
    clearSeoRedirectCache();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    if (originalAnonKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalAnonKey;
    if (originalServiceKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalServiceKey;
  });

  it("thiếu env Supabase → fail closed redirect /dang-nhap?loi=cau-hinh, không gọi Supabase", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test_key";
    const response = await proxy(req("/studio/bai-viet?tab=nhap"));
    expect(response.status).toBe(307);
    expect(redirectParams(response)).toEqual({
      pathname: "/dang-nhap",
      next: "/studio/bai-viet?tab=nhap",
      loi: "cau-hinh",
    });
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("pragma")).toBe("no-cache");
    expect(response.headers.get("expires")).toBe("0");
    expect(state.createCalls).toBe(0);
  });

  it("chưa đăng nhập → redirect /dang-nhap giữ next, no-store", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    state.user = null;
    const response = await proxy(req("/studio/bai-viet/12?tab=nhap"));
    expect(response.status).toBe(307);
    expect(redirectParams(response)).toEqual({
      pathname: "/dang-nhap",
      next: "/studio/bai-viet/12?tab=nhap",
      loi: null,
    });
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(state.createCalls).toBe(1);
    expect(state.lastOptions?.cookieOptions).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
  });

  it("role reader (hoặc thiếu/sai role) → chặn khỏi mọi route /studio/*", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    state.user = { id: "u-reader" };

    for (const role of ["reader", null, undefined, "owner"]) {
      state.role = role;
      const response = await proxy(req("/studio/bai-viet/12/edit"));
      expect(response.status, String(role)).toBe(307);
      expect(redirectParams(response), String(role)).toEqual({
        pathname: "/dang-nhap",
        next: "/studio/bai-viet/12/edit",
        loi: "khong-du-quyen",
      });
    }

    state.role = null;
    state.profileError = { message: "RLS denied" };
    const denied = await proxy(req("/studio"));
    expect(redirectParams(denied)).toEqual({
      pathname: "/dang-nhap",
      next: "/studio",
      loi: "khong-du-quyen",
    });
  });

  it("contributor trở lên được vào /studio/* và nhận no-store", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    state.user = { id: "u-editor" };
    for (const role of ["contributor", "author", "editor", "admin"]) {
      state.role = role;
      const response = await proxy(req("/studio/bai-viet"));
      expect(response.status, role).toBe(200);
      expect(response.headers.get("location"), role).toBeNull();
      expect(response.headers.get("x-middleware-next"), role).toBe("1");
      expect(response.headers.get("cache-control")).toContain("no-store");
    }
  });

  it("lỗi khi tạo client Supabase → fail closed về đăng nhập, chỉ log tên lỗi", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    state.throwOnCreate = true;
    const response = await proxy(req("/studio"));
    expect(response.status).toBe(307);
    expect(redirectParams(response)).toEqual({
      pathname: "/dang-nhap",
      next: "/studio",
      loi: null,
    });
    expect(state.logs).toEqual([["auth.proxy_session_error", "Error"]]);
    expect(JSON.stringify(state.logs)).not.toContain("secret");
  });

  it("refresh cookie qua setAll: cookie HTTP-only/SameSite=Lax + header no-store, giữ cả khi redirect", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    state.emitCookie = true;
    state.user = { id: "u-admin" };
    state.role = "admin";

    const allowed = await proxy(req("/studio"));
    const setCookie = allowed.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("sb-test-auth-token=abc.def");
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");
    expect(setCookie.toLowerCase()).toContain("path=/");
    expect(allowed.headers.get("x-auth-test")).toBe("1");
    expect(allowed.headers.get("cache-control")).toContain("no-store");

    state.role = "reader";
    const denied = await proxy(req("/studio"));
    expect(denied.status).toBe(307);
    expect(denied.headers.get("set-cookie") ?? "").toContain("sb-test-auth-token=abc.def");
    expect(denied.headers.get("x-auth-test")).toBe("1");
  });

  it("taxonomy vẫn rewrite nội bộ ?page=N và không gọi Supabase", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    state.user = null;

    const rewritten = await proxy(req("/chu-de/cong-nghe?page=2"));
    expect(rewritten.status).toBe(200);
    const rewriteHeader = rewritten.headers.get("x-middleware-rewrite");
    expect(rewriteHeader).toBeTruthy();
    expect(new URL(rewriteHeader!).pathname).toBe("/chu-de/cong-nghe/trang/2");
    expect(new URL(rewriteHeader!).searchParams.get("page")).toBeNull();
    expect(state.createCalls).toBe(0);

    const untouched = await proxy(req("/chu-de/cong-nghe?page=1"));
    expect(untouched.headers.get("x-middleware-rewrite")).toBeNull();
    expect(state.createCalls).toBe(0);

    const tagRewrite = await proxy(req("/tag/ai?page=3"));
    expect(new URL(tagRewrite.headers.get("x-middleware-rewrite")!).pathname).toBe(
      "/tag/ai/trang/3",
    );
    const authorRewrite = await proxy(req("/tac-gia/nguyen-an?page=2"));
    expect(new URL(authorRewrite.headers.get("x-middleware-rewrite")!).pathname).toBe(
      "/tac-gia/nguyen-an/trang/2",
    );
    expect(state.createCalls).toBe(0);
  });

  it("redirect 301 thật cho slug bài cũ từ seo_redirects, không đụng auth Studio", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test_key";
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      const from = url.searchParams.get("from_path");
      const rows =
        from === "eq./bai-viet/bai-cu"
          ? [{ to_path: "/bai-viet/bai-moi", status_code: "301" }]
          : from === "eq./bai-viet/bai-cu-308"
            ? [{ to_path: "/bai-viet/bai-moi", status_code: "308" }]
            : [];
      return new Response(JSON.stringify(rows), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const redirected = await proxy(req("/bai-viet/bai-cu"));
    expect(redirected.status).toBe(301);
    expect(redirected.headers.get("location")).toBe(`${ORIGIN}/bai-viet/bai-moi`);

    const redirected308 = await proxy(req("/bai-viet/bai-cu-308"));
    expect(redirected308.status).toBe(308);
    expect(redirected308.headers.get("location")).toBe(`${ORIGIN}/bai-viet/bai-moi`);

    const untouched = await proxy(req("/bai-viet/chua-co-redirect"));
    expect(untouched.status).toBe(200);
    expect(untouched.headers.get("location")).toBeNull();
    expect(untouched.headers.get("x-middleware-next")).toBe("1");
    expect(state.createCalls).toBe(0);
    expect(fetchMock).toHaveBeenCalled();
  });

  it("lỗi mạng khi tra redirect: trang bài viết vẫn chạy bình thường (fail-safe)", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test_key";
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("network down");
      }),
    );
    const response = await proxy(req("/bai-viet/bai-cu"));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(errorSpy).toHaveBeenCalledWith("seo.redirect_lookup_failed (TypeError)");
    expect(JSON.stringify(state.logs)).not.toContain("secret");
  });

  it("proxy giữ matcher taxonomy + thêm /studio/:path* + /bai-viet/:path*, KHÔNG khớp toàn site", () => {
    const source = readFileSync(path.join(process.cwd(), "src", "proxy.ts"), "utf8");
    expect(source).toContain('"/chu-de/:path*"');
    expect(source).toContain('"/tag/:path*"');
    expect(source).toContain('"/tac-gia/:path*"');
    expect(source).toContain('"/studio/:path*"');
    expect(source).toContain('"/bai-viet/:path*"');
    expect(source).not.toContain('matcher: ["/((?!');
    expect(source).not.toMatch(/matcher:\s*\[\s*["']\/:path\*["']/);
    expect(source).toContain("isStudioPath");
    expect(source).toContain("decideStudioGuard");
    expect(source).toContain("supabase.auth.getUser()");
    expect(source).not.toContain("getSession(");
    expect(source).toContain('.from("profiles")');
    expect(source).toContain('.select("role")');
    expect(source).toContain("resolveSeoRedirect");
    expect(source).toContain("NextResponse.redirect");
    expect(source).toContain("request.url");
  });
});

describe("config Supabase public + cookie options (P3-01)", () => {
  it("parseSupabasePublicConfig chuẩn hoá URL, từ chối thiếu/sai protocol", async () => {
    const { parseSupabasePublicConfig } = await import("@/lib/supabase/config");
    expect(
      parseSupabasePublicConfig({
        NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co/",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: " sb_publishable_x ",
      }),
    ).toEqual({ url: "https://abc.supabase.co", anonKey: "sb_publishable_x" });
    expect(
      parseSupabasePublicConfig({
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
      }),
    ).toEqual({ url: "http://127.0.0.1:54321", anonKey: "anon" });
    for (const source of [
      {},
      { NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co" },
      { NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" },
      { NEXT_PUBLIC_SUPABASE_URL: "ftp://abc.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" },
      { NEXT_PUBLIC_SUPABASE_URL: "not a url", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" },
      { NEXT_PUBLIC_SUPABASE_URL: "javascript:alert(1)", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" },
      { NEXT_PUBLIC_SUPABASE_URL: "  ", NEXT_PUBLIC_SUPABASE_ANON_KEY: "  " },
    ]) {
      expect(parseSupabasePublicConfig(source), JSON.stringify(source)).toBeNull();
    }
  });

  it("cookie auth luôn HttpOnly, SameSite=Lax, Path=/, Secure chỉ ở production", async () => {
    const { buildSupabaseCookieOptions, AUTH_NO_STORE_HEADERS } = await import(
      "@/lib/supabase/config"
    );
    expect(buildSupabaseCookieOptions({ isProduction: true })).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
    });
    expect(buildSupabaseCookieOptions({ isProduction: false })).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
    });
    expect(AUTH_NO_STORE_HEADERS["Cache-Control"]).toContain("no-store");
    expect(AUTH_NO_STORE_HEADERS["Pragma"]).toBe("no-cache");
    expect(AUTH_NO_STORE_HEADERS["Expires"]).toBe("0");
  });

  it("source: chỉ server/proxy import Supabase; layout gốc & component công khai không dính Supabase", () => {
    const read = (...segments: string[]) =>
      readFileSync(path.join(process.cwd(), ...segments), "utf8");
    const proxySource = read("src", "proxy.ts");
    expect(proxySource).toContain('from "@supabase/ssr"');
    const serverSource = read("src", "lib", "supabase", "server.ts");
    expect(serverSource).toContain('from "@supabase/ssr"');
    expect(serverSource).toContain("cookies()");
    expect(serverSource).toContain("buildSupabaseCookieOptions()");
    const configSource = read("src", "lib", "supabase", "config.ts");
    expect(configSource).toContain("httpOnly: true");
    expect(configSource).toContain("sameSite: \"lax\"");

    const layoutSource = read("src", "app", "layout.tsx");
    expect(layoutSource).not.toContain("supabase");
    expect(layoutSource).not.toContain("features/auth");
    const mastheadSource = read("src", "components", "editorial", "masthead.tsx");
    expect(mastheadSource).not.toContain("supabase");
    const homeSource = read("src", "features", "home", "home-page.tsx");
    expect(homeSource).not.toContain("supabase");
    const articleSource = read("src", "app", "bai-viet", "[slug]", "page.tsx");
    expect(articleSource).not.toContain("supabase");
  });
});
