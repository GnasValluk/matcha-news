import type { CookieOptions } from "@supabase/ssr";

/**
 * Cấu hình công khai của Supabase Auth (P3-01).
 *
 * Tách khỏi `server.ts` để proxy (middleware) dùng được mà không kéo
 * `next/headers`; các biến public vẫn chỉ được đọc ở server — client không
 * bao giờ import module này.
 */
export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
}

export function parseSupabasePublicConfig(
  source: Record<string, string | undefined>,
): SupabasePublicConfig | null {
  const rawUrl = source.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = source.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!rawUrl || !anonKey) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  } catch {
    return null;
  }
  return { url: rawUrl.replace(/\/+$/, ""), anonKey };
}

/** Đọc env tại thời điểm gọi — thiếu/sai cấu hình trả `null` để caller fail closed. */
export function getSupabasePublicConfig(): SupabasePublicConfig | null {
  return parseSupabasePublicConfig({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}

export interface AuthCookieOptionsInput {
  isProduction?: boolean;
}

/** Cookie phiên auth luôn HTTP-only, SameSite=Lax, Secure khi production. */
export function buildSupabaseCookieOptions(
  input: AuthCookieOptionsInput = {},
): CookieOptions {
  const isProduction = input.isProduction ?? process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
    path: "/",
  };
}

/** Header bắt buộc khi response ghi cookie auth — không để CDN/proxy cache lẫn phiên. */
export const AUTH_NO_STORE_HEADERS: Readonly<Record<string, string>> = {
  "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
  Expires: "0",
  Pragma: "no-cache",
};
