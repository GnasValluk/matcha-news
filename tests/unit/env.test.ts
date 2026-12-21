import { describe, expect, it } from "vitest";
import { parseClientEnv, parseServerEnv } from "@/lib/env";

const validClient = {
  NEXT_PUBLIC_SITE_URL: "https://matchanews.example/",
  NEXT_PUBLIC_SITE_ENV: "staging",
};

const validServer = {
  ...validClient,
  SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  DIRECT_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
};

describe("parseClientEnv", () => {
  it("normalises the site URL by removing trailing slashes", () => {
    expect(parseClientEnv(validClient).NEXT_PUBLIC_SITE_URL).toBe("https://matchanews.example");
  });

  it("fails fast with the missing variable name", () => {
    expect(() => parseClientEnv({ NEXT_PUBLIC_SITE_URL: "https://matchanews.example" })).toThrow(
      /NEXT_PUBLIC_SITE_ENV/,
    );
  });

  it("rejects non-http(s) URLs", () => {
    expect(() =>
      parseClientEnv({ ...validClient, NEXT_PUBLIC_SITE_URL: "ftp://matchanews.example" }),
    ).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });

  it("rejects unknown site environments", () => {
    expect(() => parseClientEnv({ ...validClient, NEXT_PUBLIC_SITE_ENV: "preview" })).toThrow(
      /NEXT_PUBLIC_SITE_ENV/,
    );
  });
});

describe("parseServerEnv", () => {
  it("accepts a valid core server environment", () => {
    const env = parseServerEnv(validServer);
    expect(env.DATABASE_URL).toContain("postgresql://");
    expect(env.RESEND_API_KEY).toBeUndefined();
  });

  it("rejects a missing DATABASE_URL", () => {
    const withoutDb: Record<string, string> = { ...validServer };
    delete withoutDb.DATABASE_URL;
    expect(() => parseServerEnv(withoutDb)).toThrow(/DATABASE_URL/);
  });

  it("rejects a missing service role key", () => {
    const withoutKey: Record<string, string> = { ...validServer };
    delete withoutKey.SUPABASE_SERVICE_ROLE_KEY;
    expect(() => parseServerEnv(withoutKey)).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
  });

  it("treats empty optional variables as undefined", () => {
    const env = parseServerEnv({
      ...validServer,
      RESEND_API_KEY: "",
      CRON_SECRET: "   ",
      NEWSLETTER_FROM_EMAIL: "",
    });
    expect(env.RESEND_API_KEY).toBeUndefined();
    expect(env.CRON_SECRET).toBeUndefined();
    expect(env.NEWSLETTER_FROM_EMAIL).toBeUndefined();
  });
});
