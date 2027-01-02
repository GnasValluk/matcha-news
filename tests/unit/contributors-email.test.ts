import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isContributorEmailConfigured,
  lookupAuthUserEmail,
  sendContributorApplicationDecisionEmail,
  sendContributorApplicationReceivedEmail,
} from "@/features/contributors/email";

const ENV_KEYS = [
  "RESEND_API_KEY",
  "NEWSLETTER_FROM_EMAIL",
  "CONTACT_INBOX_EMAIL",
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;
type EnvKey = (typeof ENV_KEYS)[number];

const originalEnv: Partial<Record<EnvKey, string>> = {};
for (const key of ENV_KEYS) originalEnv[key] = process.env[key];

const API_KEY = "re_test_key_do_not_log_123456";
const FROM = "ban-tin@matchanews.example";
const INBOX = "bien-tap@matchanews.example";

function setEnv(values: Partial<Record<EnvKey, string>>): void {
  for (const key of ENV_KEYS) {
    const value = values[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

function configuredEnv(overrides: Partial<Record<EnvKey, string>> = {}): void {
  setEnv({
    RESEND_API_KEY: API_KEY,
    NEWSLETTER_FROM_EMAIL: FROM,
    CONTACT_INBOX_EMAIL: INBOX,
    NEXT_PUBLIC_SITE_URL: "https://matchanews.example/",
    ...overrides,
  });
}

interface FetchCall {
  url: string;
  init: RequestInit | undefined;
}

function mockFetch(
  handler: (url: string, init?: RequestInit) => Promise<Response> | Response,
): FetchCall[] {
  const calls: FetchCall[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, init });
    return handler(url, init);
  });
  vi.stubGlobal("fetch", fn);
  return calls;
}

function readBody(call: FetchCall | undefined): {
  from: string;
  to: string[];
  subject: string;
  text: string;
} {
  expect(call?.init?.body).toBeTypeOf("string");
  return JSON.parse(String(call?.init?.body)) as {
    from: string;
    to: string[];
    subject: string;
    text: string;
  };
}

afterEach(() => {
  setEnv({});
  for (const key of ENV_KEYS) {
    const value = originalEnv[key];
    if (value !== undefined) process.env[key] = value;
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("isContributorEmailConfigured — chỉ báo đã cấu hình khi có key + địa chỉ gửi hợp lệ", () => {
  it("thiếu RESEND_API_KEY hoặc NEWSLETTER_FROM_EMAIL sai dạng → false; đủ cả hai → true", () => {
    setEnv({});
    expect(isContributorEmailConfigured()).toBe(false);

    setEnv({ RESEND_API_KEY: API_KEY });
    expect(isContributorEmailConfigured()).toBe(false);

    setEnv({ RESEND_API_KEY: API_KEY, NEWSLETTER_FROM_EMAIL: "khong-phai-email" });
    expect(isContributorEmailConfigured()).toBe(false);

    setEnv({ RESEND_API_KEY: API_KEY, NEWSLETTER_FROM_EMAIL: "a b@example.com" });
    expect(isContributorEmailConfigured()).toBe(false);

    configuredEnv({ CONTACT_INBOX_EMAIL: undefined, NEXT_PUBLIC_SITE_URL: undefined });
    expect(isContributorEmailConfigured()).toBe(true);
  });
});

describe("sendContributorApplicationReceivedEmail — báo hộp thư biên tập (P3-08)", () => {
  const input = {
    applicantName: "Nguyễn An",
    applicantEmail: "an@example.com",
    message: "Mình viết về công nghệ và muốn gửi bài phân tích.",
    sampleUrls: ["https://vidu.vn/a", "http://example.org/b"],
  };

  it("chưa cấu hình Resend hoặc thiếu hộp thư nhận → skipped, không gọi mạng", async () => {
    setEnv({});
    let calls = mockFetch(() => new Response("{}", { status: 200 }));
    expect(await sendContributorApplicationReceivedEmail(input)).toBe("skipped");
    expect(calls).toHaveLength(0);

    configuredEnv({ CONTACT_INBOX_EMAIL: undefined });
    calls = mockFetch(() => new Response("{}", { status: 200 }));
    expect(await sendContributorApplicationReceivedEmail(input)).toBe("skipped");
    expect(calls).toHaveLength(0);

    configuredEnv({ CONTACT_INBOX_EMAIL: "khong hop le" });
    calls = mockFetch(() => new Response("{}", { status: 200 }));
    expect(await sendContributorApplicationReceivedEmail(input)).toBe("skipped");
    expect(calls).toHaveLength(0);
  });

  it("đã cấu hình: POST Resend đúng payload, có link duyệt Studio, trả sent", async () => {
    configuredEnv();
    const calls = mockFetch(() => new Response(JSON.stringify({ id: "email-1" }), { status: 200 }));

    const status = await sendContributorApplicationReceivedEmail(input);
    expect(status).toBe("sent");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.resend.com/emails");
    expect(calls[0]?.init?.method).toBe("POST");
    const headers = calls[0]?.init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Bearer ${API_KEY}`);
    expect(headers["Content-Type"]).toBe("application/json");

    const body = readBody(calls[0]);
    expect(body.from).toBe(FROM);
    expect(body.to).toEqual([INBOX]);
    expect(body.subject).toContain("Đơn cộng tác mới");
    expect(body.subject).toContain("Nguyễn An");
    expect(body.text).toContain("an@example.com");
    expect(body.text).toContain("Mình viết về công nghệ");
    expect(body.text).toContain("- https://vidu.vn/a");
    expect(body.text).toContain("- http://example.org/b");
    expect(body.text).toContain("https://matchanews.example/studio/don-cong-tac");
  });

  it("thiếu NEXT_PUBLIC_SITE_URL hoặc URL sai: vẫn gửi, bỏ dòng link Studio", async () => {
    configuredEnv({ NEXT_PUBLIC_SITE_URL: undefined });
    const calls = mockFetch(() => new Response("{}", { status: 200 }));
    expect(await sendContributorApplicationReceivedEmail(input)).toBe("sent");
    const body = readBody(calls[0]);
    expect(body.text).not.toContain("Duyệt đơn trong Studio");

    configuredEnv({ NEXT_PUBLIC_SITE_URL: "ftp://matchanews.example" });
    const calls2 = mockFetch(() => new Response("{}", { status: 200 }));
    expect(await sendContributorApplicationReceivedEmail(input)).toBe("sent");
    expect(readBody(calls2[0]).text).not.toContain("Duyệt đơn trong Studio");
  });

  it("HTTP lỗi → failed, chỉ log mã trạng thái, không lộ key/email/nội dung đơn", async () => {
    configuredEnv();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(() => new Response("upstream error", { status: 500 }));

    expect(await sendContributorApplicationReceivedEmail(input)).toBe("failed");
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("status 500");
    expect(logged).not.toContain(API_KEY);
    expect(logged).not.toContain(INBOX);
    expect(logged).not.toContain("an@example.com");
    expect(logged).not.toContain("Mình viết về công nghệ");
  });

  it("lỗi mạng → failed, chỉ log tên lỗi", async () => {
    configuredEnv();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(() => {
      throw new TypeError("fetch failed");
    });

    expect(await sendContributorApplicationReceivedEmail(input)).toBe("failed");
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("(TypeError)");
    expect(logged).not.toContain(API_KEY);
    expect(logged).not.toContain("an@example.com");
  });
});

describe("sendContributorApplicationDecisionEmail — kết quả duyệt cho ứng viên (P3-08)", () => {
  it("chưa cấu hình Resend hoặc email ứng viên trống/sai → skipped, không gọi mạng", async () => {
    setEnv({});
    let calls = mockFetch(() => new Response("{}", { status: 200 }));
    expect(
      await sendContributorApplicationDecisionEmail({
        to: "an@example.com",
        applicantName: "Nguyễn An",
        status: "approved",
      }),
    ).toBe("skipped");
    expect(calls).toHaveLength(0);

    configuredEnv();
    for (const to of [null, undefined, "", "   ", "khong-phai-email", "a b@example.com"]) {
      calls = mockFetch(() => new Response("{}", { status: 200 }));
      expect(
        await sendContributorApplicationDecisionEmail({
          to: to as string | null,
          applicantName: "Nguyễn An",
          status: "approved",
        }),
        String(to),
      ).toBe("skipped");
      expect(calls, String(to)).toHaveLength(0);
    }
  });

  it("duyệt: gửi tới email ứng viên kèm lời nhắn biên tập + link Studio", async () => {
    configuredEnv();
    const calls = mockFetch(() => new Response(JSON.stringify({ id: "email-2" }), { status: 200 }));

    expect(
      await sendContributorApplicationDecisionEmail({
        to: "  an@example.com  ",
        applicantName: "Nguyễn An",
        status: "approved",
        reviewNote: "  Chào mừng bạn đến với tòa soạn!  ",
      }),
    ).toBe("sent");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.resend.com/emails");
    const body = readBody(calls[0]);
    expect(body.to).toEqual(["an@example.com"]);
    expect(body.subject).toContain("đã được duyệt");
    expect(body.text).toContain("Chào Nguyễn An");
    expect(body.text).toContain("vai trò Cộng tác viên");
    expect(body.text).toContain("Lời nhắn từ biên tập:");
    expect(body.text).toContain("Chào mừng bạn đến với tòa soạn!");
    expect(body.text).toContain("https://matchanews.example/studio");
  });

  it("từ chối: nêu phản hồi từ biên tập nếu có, link về /cong-tac, không gắn link Studio", async () => {
    configuredEnv();
    const calls = mockFetch(() => new Response("{}", { status: 200 }));

    expect(
      await sendContributorApplicationDecisionEmail({
        to: "an@example.com",
        applicantName: "Nguyễn An",
        status: "rejected",
        reviewNote: "Thiếu nguồn dẫn, bạn bổ sung nhé.",
      }),
    ).toBe("sent");
    const withNote = readBody(calls[0]);
    expect(withNote.to).toEqual(["an@example.com"]);
    expect(withNote.subject).toContain("Phản hồi về đơn xin cộng tác");
    expect(withNote.text).toContain("chưa thể duyệt");
    expect(withNote.text).toContain("Phản hồi từ biên tập:");
    expect(withNote.text).toContain("Thiếu nguồn dẫn, bạn bổ sung nhé.");
    expect(withNote.text).toContain("https://matchanews.example/cong-tac");
    expect(withNote.text).not.toContain("https://matchanews.example/studio");

    const calls2 = mockFetch(() => new Response("{}", { status: 200 }));
    await sendContributorApplicationDecisionEmail({
      to: "an@example.com",
      applicantName: "Nguyễn An",
      status: "rejected",
    });
    const withoutNote = readBody(calls2[0]);
    expect(withoutNote.text).not.toContain("Phản hồi từ biên tập:");
  });

  it("lỗi HTTP/mạng → failed; log không lộ key hay email ứng viên", async () => {
    configuredEnv();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(() => new Response("bad", { status: 429 }));

    expect(
      await sendContributorApplicationDecisionEmail({
        to: "an@example.com",
        applicantName: "Nguyễn An",
        status: "approved",
      }),
    ).toBe("failed");
    const logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("status 429");
    expect(logged).not.toContain(API_KEY);
    expect(logged).not.toContain("an@example.com");

    errorSpy.mockClear();
    mockFetch(() => {
      throw new RangeError("socket closed");
    });
    expect(
      await sendContributorApplicationDecisionEmail({
        to: "an@example.com",
        applicantName: "Nguyễn An",
        status: "rejected",
        reviewNote: "bí mật",
      }),
    ).toBe("failed");
    const networkLog = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(networkLog).toContain("(RangeError)");
    expect(networkLog).not.toContain("bí mật");
    expect(networkLog).not.toContain(API_KEY);
  });
});

describe("lookupAuthUserEmail — tra email ứng viên qua Supabase Admin API (P3-08)", () => {
  it("thiếu userId hoặc thiếu env service-role / URL sai → null, không gọi mạng", async () => {
    const calls = mockFetch(() => new Response("{}", { status: 200 }));

    expect(await lookupAuthUserEmail("")).toBeNull();
    expect(await lookupAuthUserEmail("   ")).toBeNull();
    expect(await lookupAuthUserEmail(42 as unknown as string)).toBeNull();

    setEnv({});
    expect(await lookupAuthUserEmail("user-1")).toBeNull();

    setEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co" });
    expect(await lookupAuthUserEmail("user-1")).toBeNull();

    setEnv({
      NEXT_PUBLIC_SUPABASE_URL: "ftp://project.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_fake",
    });
    expect(await lookupAuthUserEmail("user-1")).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("gọi Admin API bằng service-role, mã hoá userId, trả email đã trim", async () => {
    setEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co/",
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_fake_lookup_key",
    });
    const calls = mockFetch(
      () => new Response(JSON.stringify({ id: "user/1", email: "  an@example.com  " }), { status: 200 }),
    );

    expect(await lookupAuthUserEmail("user/1")).toBe("an@example.com");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://project.supabase.co/auth/v1/admin/users/user%2F1");
    expect(calls[0]?.init?.method).toBe("GET");
    const headers = calls[0]?.init?.headers as Record<string, string>;
    expect(headers.apikey).toBe("sb_secret_fake_lookup_key");
    expect(headers.Authorization).toBe("Bearer sb_secret_fake_lookup_key");
    expect(headers.Accept).toBe("application/json");
  });

  it("HTTP lỗi / payload thiếu hoặc sai email / lỗi mạng → null; log chỉ trạng thái hoặc tên lỗi", async () => {
    setEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_fake_lookup_key",
    });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    mockFetch(() => new Response("not found", { status: 404 }));
    expect(await lookupAuthUserEmail("missing")).toBeNull();
    let logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("status 404");
    expect(logged).not.toContain("sb_secret_fake_lookup_key");

    for (const payload of [
      null,
      "string",
      [],
      {},
      { email: "" },
      { email: "khong-phai-email" },
      { email: 42 },
      { email: "a b@example.com" },
    ]) {
      errorSpy.mockClear();
      mockFetch(() => new Response(JSON.stringify(payload), { status: 200 }));
      expect(await lookupAuthUserEmail("user-1"), JSON.stringify(payload)).toBeNull();
    }

    errorSpy.mockClear();
    mockFetch(() => {
      throw new Error("network exploded sb_secret_fake_lookup_key");
    });
    expect(await lookupAuthUserEmail("user-1")).toBeNull();
    logged = errorSpy.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("(Error)");
    expect(logged).not.toContain("sb_secret_fake_lookup_key");
  });
});
