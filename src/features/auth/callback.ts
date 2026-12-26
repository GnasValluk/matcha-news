import { NextResponse } from "next/server";
import { getClientEnv } from "@/lib/env";
import { AUTH_NO_STORE_HEADERS } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  parseAuthCallbackOtpType,
  type AuthCallbackOtpType,
} from "./guard";
import { buildLoginHref, safeNextPath, STUDIO_HOME_PATH } from "./paths";

/** Lỗi tối thiểu từ Supabase Auth — chỉ dùng để quyết định redirect, không lộ message. */
export interface AuthCallbackErrorLike {
  name?: string | null;
  code?: string | null;
  status?: number | null;
  message?: string | null;
}

export interface AuthCallbackDeps {
  exchangeCode: (code: string) => Promise<{ error: AuthCallbackErrorLike | null }>;
  verifyOtp: (params: {
    tokenHash: string;
    type: AuthCallbackOtpType;
  }) => Promise<{ error: AuthCallbackErrorLike | null }>;
  siteOrigin: () => string;
}

const MAX_TOKEN_LENGTH = 1024;

function createDefaultDeps(): AuthCallbackDeps {
  return {
    siteOrigin: () => getClientEnv().NEXT_PUBLIC_SITE_URL,
    exchangeCode: async (code) => {
      const supabase = await createSupabaseServerClient();
      if (!supabase) return { error: { code: "auth_not_configured" } };
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      return { error: error ?? null };
    },
    verifyOtp: async ({ tokenHash, type }) => {
      const supabase = await createSupabaseServerClient();
      if (!supabase) return { error: { code: "auth_not_configured" } };
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      return { error: error ?? null };
    },
  };
}

function redirectResponse(location: string, origin: string): NextResponse {
  const base = origin.endsWith("/") ? origin : `${origin}/`;
  const target = new URL(location, base);
  const response = NextResponse.redirect(target, 307);
  for (const [key, value] of Object.entries(AUTH_NO_STORE_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

/**
 * Handler GET `/auth/callback` (P3-01):
 * - `?code=` (PKCE, magic link mặc định của `@supabase/ssr`) → `exchangeCodeForSession`.
 * - `?token_hash=&type=` (email template tuỳ biến) → `verifyOtp` với allowlist type.
 * - Mọi nhánh lỗi → `/dang-nhap?loi=callback&next=...`, không lộ chi tiết Supabase.
 * - `next` luôn qua `safeNextPath` (chặn open redirect / vòng lặp auth).
 */
export function createAuthCallbackHandler(
  overrides: Partial<AuthCallbackDeps> = {},
): (request: Request) => Promise<Response> {
  return async function handleAuthCallback(request: Request): Promise<Response> {
    const deps: AuthCallbackDeps = { ...createDefaultDeps(), ...overrides };
    const url = new URL(request.url);
    const next = safeNextPath(url.searchParams.get("next") ?? STUDIO_HOME_PATH);
    const code = url.searchParams.get("code")?.trim() ?? "";
    const tokenHash = url.searchParams.get("token_hash")?.trim() ?? "";
    const otpType = parseAuthCallbackOtpType(url.searchParams.get("type"));

    let failed = false;
    try {
      if (code.length > 0 && code.length <= MAX_TOKEN_LENGTH) {
        const { error } = await deps.exchangeCode(code);
        failed = Boolean(error);
      } else if (
        tokenHash.length > 0 &&
        tokenHash.length <= MAX_TOKEN_LENGTH &&
        otpType !== null
      ) {
        const { error } = await deps.verifyOtp({ tokenHash, type: otpType });
        failed = Boolean(error);
      } else {
        failed = true;
      }
    } catch (error) {
      console.error("auth.callback_failed", error instanceof Error ? error.name : "unknown");
      failed = true;
    }

    let origin = "http://localhost";
    try {
      origin = deps.siteOrigin();
    } catch {
      // Env site lỗi: vẫn redirect tương đối được nhờ origin mặc định ở trên.
    }

    if (failed) {
      return redirectResponse(buildLoginHref(next, "callback"), origin);
    }
    return redirectResponse(next, origin);
  };
}
