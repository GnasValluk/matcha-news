import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");

interface BootstrapModule {
  BOOTSTRAP_ADMIN_ROLE: string;
  BOOTSTRAP_EMAIL_MAX_LENGTH: number;
  normalizeBootstrapEmail: (input: unknown) => string | null;
  parseBootstrapArgs: (argv: string[]) => Record<string, unknown>;
  parseBootstrapEnv: (source: Record<string, string | undefined>) => {
    projectUrl: string;
    serviceKey: string;
    databaseUrl: string;
  };
  runBootstrapAdmin: (input: {
    email: string;
    displayName?: string | null;
    confirmed?: boolean;
    dryRun?: boolean;
    env?: Record<string, string | undefined>;
    fetchImpl?: typeof fetch;
    log?: (line: string) => void;
  }) => Promise<Record<string, unknown>>;
}

async function loadScript(): Promise<BootstrapModule> {
  // @ts-expect-error — script ESM thuần không có khai báo type riêng.
  const mod = await import("../../../scripts/bootstrap-admin.mjs");
  return mod as BootstrapModule;
}

describe("script bootstrap admin (P3-01)", () => {
  it("package.json có lệnh auth:bootstrap nạp .env.local; .env.example đủ biến Supabase", () => {
    const pkg = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
    expect(pkg.scripts["auth:bootstrap"]).toBe(
      "node --env-file-if-exists=.env.local scripts/bootstrap-admin.mjs",
    );
    const envExample = read(".env.example");
    expect(envExample).toContain("NEXT_PUBLIC_SUPABASE_URL=");
    expect(envExample).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY=");
    expect(envExample).toContain("SUPABASE_SERVICE_ROLE_KEY=");
    expect(envExample).not.toMatch(/sb_secret_[A-Za-z0-9]/);
  });

  it("nguồn script có bước tạo user qua Admin API, nâng role admin, audit log và bắt buộc --yes", () => {
    const source = read("scripts", "bootstrap-admin.mjs");
    expect(source).toContain("auth/v1/admin/users");
    expect(source).toContain("email_confirm: true");
    expect(source).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(source).toContain("DATABASE_URL");
    expect(source).toContain("public.profiles");
    expect(source).toContain("audit_logs");
    expect(source).toContain("auth.bootstrap_admin");
    expect(source).toContain("--yes");
    expect(source).toContain("--dry-run");
    expect(source).toContain("ON CONFLICT (id) DO NOTHING");
    expect(source).not.toMatch(/sb_secret_[A-Za-z0-9]/);
    expect(source).not.toContain("console.log(serviceKey)");
  });

  it("normalizeBootstrapEmail trim/lowercase và từ chối email sai", async () => {
    const script = await loadScript();
    expect(script.normalizeBootstrapEmail("  Chu@ViDu.VN ")).toBe("chu@vidu.vn");
    for (const invalid of ["", "chu", "chu@", "@vidu.vn", "chu@vidu", `${"a".repeat(250)}@vidu.vn`, null, undefined, 1]) {
      expect(script.normalizeBootstrapEmail(invalid), String(invalid)).toBeNull();
    }
  });

  it("parseBootstrapArgs hỗ trợ --email/--name/--yes/--dry-run/--help và báo lỗi tham số lạ", async () => {
    const script = await loadScript();
    expect(
      script.parseBootstrapArgs(["--email", "Chu@ViDu.vn", "--name", "Chủ dự án", "--yes"]),
    ).toEqual({
      email: "chu@vidu.vn",
      displayName: "Chủ dự án",
      confirmed: true,
      dryRun: false,
    });
    expect(script.parseBootstrapArgs(["--email=chu@vidu.vn", "--dry-run"])).toEqual({
      email: "chu@vidu.vn",
      displayName: null,
      confirmed: false,
      dryRun: true,
    });
    expect(script.parseBootstrapArgs(["--help"])).toMatchObject({ help: true });

    const missingEmail = script.parseBootstrapArgs(["--yes"]);
    expect(missingEmail.error).toContain("--email");
    expect(missingEmail.usage).toContain("--email");
    expect(script.parseBootstrapArgs(["--email"]).error).toContain("Thiếu giá trị");
    expect(script.parseBootstrapArgs(["--email", "a@b.vn", "--name"]).error).toContain(
      "Thiếu giá trị",
    );
    expect(script.parseBootstrapArgs(["--email", "a@b.vn", "--name", "   "]).error).toContain(
      "--name",
    );
    expect(script.parseBootstrapArgs(["--email", "a@b.vn", "--name", "x".repeat(81)]).error).toContain(
      "--name",
    );
    expect(script.parseBootstrapArgs(["--email", "a@b.vn", "--unknown"]).error).toContain(
      "Tham số không hỗ trợ",
    );
  });

  it("parseBootstrapEnv kiểm tra URL/key/DB, thông báo lỗi không lộ secret", async () => {
    const script = await loadScript();
    const valid = script.parseBootstrapEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co/",
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_fake_for_test",
      DATABASE_URL: "postgresql://user:pass@127.0.0.1:6543/postgres",
    });
    expect(valid).toEqual({
      projectUrl: "https://abc.supabase.co",
      serviceKey: "sb_secret_fake_for_test",
      databaseUrl: "postgresql://user:pass@127.0.0.1:6543/postgres",
    });

    const cases: Array<[Record<string, string | undefined>, string]> = [
      [{}, "NEXT_PUBLIC_SUPABASE_URL"],
      [
        { NEXT_PUBLIC_SUPABASE_URL: "ftp://abc.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "x" },
        "NEXT_PUBLIC_SUPABASE_URL",
      ],
      [{ NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co" }, "SUPABASE_SERVICE_ROLE_KEY"],
      [
        {
          NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
          SUPABASE_SERVICE_ROLE_KEY: "sb_secret_do_not_print",
        },
        "DATABASE_URL",
      ],
      [
        {
          NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
          SUPABASE_SERVICE_ROLE_KEY: "sb_secret_do_not_print",
          DATABASE_URL: "mysql://nope",
        },
        "DATABASE_URL",
      ],
    ];
    for (const [env, expected] of cases) {
      let caught: unknown = null;
      try {
        script.parseBootstrapEnv(env);
      } catch (error) {
        caught = error;
      }
      expect(caught, expected).toBeInstanceOf(Error);
      const message = (caught as Error).message;
      expect(message).toContain(expected);
      expect(message).not.toContain("sb_secret_do_not_print");
    }
  });

  it("runBootstrapAdmin từ chối email sai và thiếu --yes trước khi chạm DB/mạng", async () => {
    const script = await loadScript();
    const env = {
      NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_fake",
      DATABASE_URL: "postgresql://user:pass@127.0.0.1:6543/postgres",
    };
    let fetchCalled = 0;
    const fetchImpl = (async () => {
      fetchCalled += 1;
      throw new Error("must not fetch");
    }) as unknown as typeof fetch;

    await expect(
      script.runBootstrapAdmin({ email: "sai-email", env, fetchImpl }),
    ).rejects.toThrow("Email không hợp lệ");

    await expect(
      script.runBootstrapAdmin({ email: "chu@vidu.vn", env, fetchImpl }),
    ).rejects.toThrow("--yes");

    await expect(
      script.runBootstrapAdmin({ email: "chu@vidu.vn", env: {}, confirmed: true, fetchImpl }),
    ).rejects.toThrow("NEXT_PUBLIC_SUPABASE_URL");

    expect(fetchCalled).toBe(0);
  });
});
