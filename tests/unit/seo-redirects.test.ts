import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SEO_REDIRECT_CACHE_MAX_ENTRIES,
  SEO_REDIRECT_NEGATIVE_TTL_MS,
  SEO_REDIRECT_CACHE_TTL_MS,
  clearSeoRedirectCache,
  extractArticleSlugFromPath,
  isSafeInternalRedirectPath,
  resolveSeoRedirect,
} from "@/lib/seo/redirects";

const SUPABASE_URL = "https://project.supabase.co";
const SERVICE_KEY = "sb_secret_test_key_khong_duoc_log";
const originalSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const originalServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

type FetchImpl = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

function mockFetch(
  handler: (url: URL, init?: RequestInit) => unknown,
): ReturnType<typeof vi.fn<FetchImpl>> {
  const fetchMock = vi.fn<FetchImpl>(async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    const body = await handler(url, init);
    if (body instanceof Response) return body;
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function fromPathOf(url: URL): string {
  const raw = url.searchParams.get("from_path") ?? "";
  return raw.startsWith("eq.") ? raw.slice(3) : raw;
}

beforeEach(() => {
  clearSeoRedirectCache();
  process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = SERVICE_KEY;
});

afterEach(() => {
  clearSeoRedirectCache();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (originalSupabaseUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = originalSupabaseUrl;
  if (originalServiceKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = originalServiceKey;
});

describe("Helper redirect bài viết (P3-06)", () => {
  it("extractArticleSlugFromPath chỉ nhận /bai-viet/{slug} một cấp", () => {
    expect(extractArticleSlugFromPath("/bai-viet/tra-sua-mua-dong")).toBe("tra-sua-mua-dong");
    expect(extractArticleSlugFromPath("/bai-viet/tra-sua-mua-dong/")).toBe("tra-sua-mua-dong");
    expect(extractArticleSlugFromPath("/bai-viet/a")).toBe("a");
    for (const invalid of [
      "/bai-viet/",
      "/bai-viet",
      "/bai-viet/a/b",
      "/bai-viet/ABC",
      "/bai-viet/a_b",
      "/bai-viet/a--b",
      "/chu-de/cong-nghe",
      "/",
      "",
    ]) {
      expect(extractArticleSlugFromPath(invalid), invalid).toBeNull();
    }
    expect(extractArticleSlugFromPath(null as unknown as string)).toBeNull();
  });

  it("isSafeInternalRedirectPath chỉ nhận đường dẫn nội bộ /… an toàn", () => {
    for (const valid of ["/", "/bai-viet/moi", "/bai-viet/moi?x=1", "/chu-de/cong-nghe"]) {
      expect(isSafeInternalRedirectPath(valid), valid).toBe(true);
    }
    for (const invalid of [
      "",
      "   ",
      " //evil.example",
      "//evil.example/a",
      "https://evil.example/a",
      "bai-viet/moi",
      "/a\\b",
      "/a b",
      " /a",
      "/a ",
      "/a\nb",
      "/a\u0000b",
    ]) {
      expect(isSafeInternalRedirectPath(invalid), JSON.stringify(invalid)).toBe(false);
    }
    expect(isSafeInternalRedirectPath(undefined as unknown as string)).toBe(false);
  });
});

describe("resolveSeoRedirect — tra seo_redirects qua REST service-role, cache & fail-safe", () => {
  it("thiếu env/khoá service-role: trả null, không gọi mạng", async () => {
    const fetchMock = mockFetch(() => []);
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    expect(await resolveSeoRedirect("/bai-viet/cu")).toBeNull();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://khong-phai-url";
    expect(await resolveSeoRedirect("/bai-viet/cu")).toBeNull();
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(await resolveSeoRedirect("/bai-viet/cu")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("đường dẫn không phải bài viết một cấp: trả null, không gọi mạng", async () => {
    const fetchMock = mockFetch(() => []);
    for (const path of ["/bai-viet/cu/them", "/chu-de/cong-nghe", "/bai-viet/"]) {
      expect(await resolveSeoRedirect(path), path).toBeNull();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("tìm thấy redirect 301: gọi đúng endpoint REST kèm apikey service-role, trả đích nội bộ", async () => {
    const fetchMock = mockFetch((url) => {
      if (fromPathOf(url) === "/bai-viet/cu") {
        return [{ to_path: "/bai-viet/moi", status_code: "301" }];
      }
      return [];
    });
    const result = await resolveSeoRedirect("/bai-viet/cu");
    expect(result).toEqual({ toPath: "/bai-viet/moi", statusCode: 301 });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [firstUrl, firstInit] = fetchMock.mock.calls[0]!;
    const url = new URL(String(firstUrl));
    expect(url.origin + url.pathname).toBe(`${SUPABASE_URL}/rest/v1/seo_redirects`);
    expect(url.searchParams.get("select")).toBe("to_path,status_code");
    expect(url.searchParams.get("from_path")).toBe("eq./bai-viet/cu");
    expect(url.searchParams.get("limit")).toBe("1");
    expect(firstInit?.method).toBe("GET");
    expect(firstInit?.cache).toBe("no-store");
    expect(firstInit?.headers).toMatchObject({
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      Accept: "application/json",
    });
  });

  it("hỗ trợ status 308; status lạ hoặc đích không an toàn bị bỏ qua", async () => {
    mockFetch((url) =>
      fromPathOf(url) === "/bai-viet/cu"
        ? [{ to_path: "/bai-viet/moi", status_code: "308" }]
        : [],
    );
    expect(await resolveSeoRedirect("/bai-viet/cu")).toEqual({
      toPath: "/bai-viet/moi",
      statusCode: 308,
    });

    clearSeoRedirectCache();
    mockFetch(() => [{ to_path: "/bai-viet/moi", status_code: "302" }]);
    expect(await resolveSeoRedirect("/bai-viet/cu-2")).toBeNull();

    clearSeoRedirectCache();
    mockFetch(() => [{ to_path: "//evil.example/a", status_code: "301" }]);
    expect(await resolveSeoRedirect("/bai-viet/cu-3")).toBeNull();

    clearSeoRedirectCache();
    mockFetch(() => ({ to_path: "/bai-viet/moi", status_code: "301" }));
    expect(await resolveSeoRedirect("/bai-viet/cu-4")).toBeNull();
  });

  it("gộp chuỗi redirect nhiều bước tới đích cuối, dừng ở đích ngoài /bai-viet", async () => {
    mockFetch((url) => {
      switch (fromPathOf(url)) {
        case "/bai-viet/a":
          return [{ to_path: "/bai-viet/b", status_code: "301" }];
        case "/bai-viet/b":
          return [{ to_path: "/bai-viet/c", status_code: "301" }];
        case "/bai-viet/c":
          return [{ to_path: "/chu-de/cong-nghe", status_code: "301" }];
        default:
          return [];
      }
    });
    expect(await resolveSeoRedirect("/bai-viet/a")).toEqual({
      toPath: "/chu-de/cong-nghe",
      statusCode: 301,
    });
  });

  it("vòng lặp redirect (kể cả tự trỏ về mình) → bỏ redirect trả null, không để trình duyệt loop", async () => {
    mockFetch((url) => {
      const from = fromPathOf(url);
      if (from === "/bai-viet/a") return [{ to_path: "/bai-viet/b", status_code: "301" }];
      if (from === "/bai-viet/b") return [{ to_path: "/bai-viet/a", status_code: "301" }];
      return [];
    });
    expect(await resolveSeoRedirect("/bai-viet/a")).toBeNull();

    clearSeoRedirectCache();
    mockFetch(() => [{ to_path: "/bai-viet/tu-tro", status_code: "301" }]);
    expect(await resolveSeoRedirect("/bai-viet/tu-tro")).toBeNull();
  });

  it("cache kết quả dương 60s và kết quả âm 15s; clearSeoRedirectCache xoá cache", async () => {
    let now = 1_000_000;
    const fetchMock = mockFetch((url) => {
      if (fromPathOf(url) === "/bai-viet/cu") {
        return [{ to_path: "/bai-viet/moi", status_code: "301" }];
      }
      return [];
    });

    expect(await resolveSeoRedirect("/bai-viet/cu", () => now)).toEqual({
      toPath: "/bai-viet/moi",
      statusCode: 301,
    });
    const callsAfterFirst = fetchMock.mock.calls.length;
    expect(await resolveSeoRedirect("/bai-viet/cu", () => now + 1000)).toEqual({
      toPath: "/bai-viet/moi",
      statusCode: 301,
    });
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirst);

    now += SEO_REDIRECT_CACHE_TTL_MS + 1;
    await resolveSeoRedirect("/bai-viet/cu", () => now);
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirst + 2);

    now += 5_000;
    await resolveSeoRedirect("/bai-viet/khong-co", () => now);
    const callsAfterMiss = fetchMock.mock.calls.length;
    await resolveSeoRedirect("/bai-viet/khong-co", () => now + SEO_REDIRECT_NEGATIVE_TTL_MS - 1);
    expect(fetchMock.mock.calls.length).toBe(callsAfterMiss);
    await resolveSeoRedirect("/bai-viet/khong-co", () => now + SEO_REDIRECT_NEGATIVE_TTL_MS + 1);
    expect(fetchMock.mock.calls.length).toBe(callsAfterMiss + 1);

    clearSeoRedirectCache();
    await resolveSeoRedirect("/bai-viet/cu", () => now);
    expect(fetchMock.mock.calls.length).toBeGreaterThan(callsAfterMiss + 1);
  });

  it("cache giới hạn số mục, vẫn tra đúng sau khi bị đẩy khỏi cache", async () => {
    const fetchMock = mockFetch((url) => {
      if (fromPathOf(url) === "/bai-viet/dau-tien") {
        return [{ to_path: "/bai-viet/moi", status_code: "301" }];
      }
      return [];
    });
    expect(await resolveSeoRedirect("/bai-viet/dau-tien")).toEqual({
      toPath: "/bai-viet/moi",
      statusCode: 301,
    });
    for (let index = 0; index < SEO_REDIRECT_CACHE_MAX_ENTRIES + 5; index += 1) {
      // Mỗi entry mới đẩy entry cũ ra khỏi cache LRU.
      expect(await resolveSeoRedirect(`/bai-viet/phu-${index}`)).toBeNull();
    }
    const before = fetchMock.mock.calls.length;
    expect(await resolveSeoRedirect("/bai-viet/dau-tien")).toEqual({
      toPath: "/bai-viet/moi",
      statusCode: 301,
    });
    expect(fetchMock.mock.calls.length).toBeGreaterThan(before);
  });

  it("lỗi mạng/HTTP: fail-safe trả null, chỉ log tên lỗi không lộ URL/khoá", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi.fn<FetchImpl>(async () => {
      throw new TypeError(`fetch failed ${SERVICE_KEY}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await resolveSeoRedirect("/bai-viet/cu")).toBeNull();
    const logged = errorSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("seo.redirect_lookup_failed (TypeError)");
    expect(logged).not.toContain(SERVICE_KEY);
    expect(logged).not.toContain(SUPABASE_URL);

    clearSeoRedirectCache();
    mockFetch(() => new Response("lỗi", { status: 500 }));
    expect(await resolveSeoRedirect("/bai-viet/cu-2")).toBeNull();

    clearSeoRedirectCache();
    mockFetch(() => {
      throw new RangeError("body lỗi");
    });
    expect(await resolveSeoRedirect("/bai-viet/cu-3")).toBeNull();
  });
});
