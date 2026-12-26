import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { buildSupabaseCookieOptions, getSupabasePublicConfig } from "./config";

/**
 * Supabase client phía server (P3-01) dùng cookie HTTP-only qua `@supabase/ssr`.
 *
 * - Chỉ import trong Server Component / Server Action / Route Handler / proxy.
 * - Trả `null` khi thiếu env Supabase để build/CI không cần secret vẫn chạy;
 *   mọi caller phải fail closed (redirect đăng nhập hoặc báo lỗi thân thiện).
 * - `setAll` bị chặn trong Server Component (Next chỉ cho ghi cookie ở Action/
 *   Route Handler); khi đó proxy đã refresh phiên trước khi layout render.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  const config = getSupabasePublicConfig();
  if (!config) return null;

  const cookieStore = await cookies();
  const cookieOptions = buildSupabaseCookieOptions();

  return createServerClient(config.url, config.anonKey, {
    cookieOptions,
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        for (const { name, value, options } of cookiesToSet) {
          try {
            cookieStore.set(name, value, { ...options, ...cookieOptions });
          } catch {
            // Server Component: không ghi được cookie từ đây — proxy lo refresh.
          }
        }
      },
    },
  });
}
