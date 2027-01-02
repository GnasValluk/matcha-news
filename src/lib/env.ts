import { z } from "zod";

const emptyToUndefined = (value: unknown): unknown =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

export const SITE_ENVS = ["development", "staging", "production"] as const;
export const siteEnvSchema = z.enum(SITE_ENVS);
export type SiteEnv = z.infer<typeof siteEnvSchema>;

const httpUrlSchema = z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, ""));

const postgresUrlSchema = z.url({ protocol: /^postgres(?:ql)?$/ });

const optionalString = z.preprocess(emptyToUndefined, z.string().min(1).optional());
const optionalUrl = z.preprocess(emptyToUndefined, z.url().optional());
const optionalEmail = z.preprocess(emptyToUndefined, z.email().optional());

/** Biến public — được Next.js inline vào client bundle (phải truy cập trực tiếp process.env.X). */
export const clientEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: httpUrlSchema,
  NEXT_PUBLIC_SITE_ENV: siteEnvSchema,
  NEXT_PUBLIC_SUPABASE_URL: z.preprocess(emptyToUndefined, z.url().optional()),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: optionalString,
  NEXT_PUBLIC_PLAUSIBLE_DOMAIN: optionalString,
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;

/** Biến server — KHÔNG bao giờ import vào client component. */
export const serverEnvSchema = clientEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.preprocess(
    emptyToUndefined,
    z.string().min(1, "SUPABASE_SERVICE_ROLE_KEY is required"),
  ),
  DATABASE_URL: z.preprocess(emptyToUndefined, postgresUrlSchema),
  DIRECT_URL: z.preprocess(emptyToUndefined, postgresUrlSchema),

  UPSTASH_REDIS_REST_URL: optionalUrl,
  UPSTASH_REDIS_REST_TOKEN: optionalString,

  RESEND_API_KEY: optionalString,
  NEWSLETTER_FROM_EMAIL: optionalEmail,
  CONTACT_INBOX_EMAIL: optionalEmail,

  CRON_SECRET: optionalString,
  REVALIDATE_SECRET: optionalString,

  INDEXNOW_KEY: optionalString,
  GSC_SERVICE_ACCOUNT_EMAIL: optionalEmail,
  GSC_SERVICE_ACCOUNT_PRIVATE_KEY: optionalString,
  GSC_SITE_URL: optionalString,

  SENTRY_DSN: optionalString,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
}

/** Parse thuần — dùng được trong test, không đọc process.env ngầm. */
export function parseClientEnv(source: Record<string, string | undefined>): ClientEnv {
  const result = clientEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid client environment variables:\n${formatIssues(result.error)}`);
  }
  return result.data;
}

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid server environment variables:\n${formatIssues(result.error)}`);
  }
  return result.data;
}

let cachedClientEnv: ClientEnv | undefined;
let cachedServerEnv: ServerEnv | undefined;

/** Fail-fast khi thiếu biến public bắt buộc. */
export function getClientEnv(): ClientEnv {
  cachedClientEnv ??= parseClientEnv({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_SITE_ENV: process.env.NEXT_PUBLIC_SITE_ENV,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_PLAUSIBLE_DOMAIN: process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN,
  });
  return cachedClientEnv;
}

/** Chỉ gọi ở server (route handler, server action, script). */
export function getServerEnv(): ServerEnv {
  cachedServerEnv ??= parseServerEnv(process.env);
  return cachedServerEnv;
}

export interface SupabaseStorageEnv {
  url: string;
  serviceRoleKey: string;
}

/**
 * Cấu hình Supabase Storage (P3-05) — chỉ server, dùng service role key.
 * Trả `null` (fail-safe) khi thiếu env hoặc env chưa hợp lệ để route upload báo
 * lỗi tiếng Việt thân thiện thay vì crash. Không bao giờ gửi object này ra client.
 * Đặt tại đây để mọi nơi khác chỉ đọc qua hàm, không truy cập trực tiếp biến secret.
 */
export function getSupabaseStorageEnv(): SupabaseStorageEnv | null {
  try {
    const env = getServerEnv();
    const rawUrl = env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
    if (!rawUrl || !serviceRoleKey) return null;
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return { url: rawUrl.replace(/\/+$/, ""), serviceRoleKey };
  } catch {
    return null;
  }
}

/**
 * Cấu hình Supabase service-role cho tra `seo_redirects` trong proxy (P3-06).
 * Đọc env trực tiếp từng lần (không cache) để fail-safe ngay khi thiếu/sai env
 * và để test điều khiển được biến môi trường; trả `null` thay vì ném lỗi.
 */
export function getSupabaseServiceEnv(): SupabaseStorageEnv | null {
  try {
    const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!rawUrl || !serviceRoleKey) return null;
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return { url: rawUrl.replace(/\/+$/, ""), serviceRoleKey };
  } catch {
    return null;
  }
}
