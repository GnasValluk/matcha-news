"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getClientEnv } from "@/lib/env";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mapAuthError, type AuthErrorLike } from "./errors";
import { buildAuthCallbackUrl, safeNextPath, STUDIO_HOME_PATH } from "./paths";
import { checkAuthRateLimit, clientIpFromHeaders } from "./rate-limit";
import { parseAuthEmail, parseAuthOtp } from "./schemas";
import type { AuthActionState } from "./types";

const authRateLimiter = new SlidingWindowRateLimiter();

const RATE_LIMIT_MESSAGE = "Bạn thao tác hơi nhanh. Vui lòng thử lại sau ít phút.";
const CONFIG_ERROR_MESSAGE =
  "Đăng nhập chưa được cấu hình trên môi trường này. Bạn quay lại sau nhé.";
const EMAIL_ERROR_MESSAGE = "Email chưa đúng định dạng — ví dụ ban@vidu.vn.";
const TOKEN_ERROR_MESSAGE = "Mã xác nhận gồm đúng 6 chữ số.";
const GENERIC_SEND_ERROR = "Chưa gửi được mã xác nhận. Bạn thử lại sau ít phút nhé.";
const GENERIC_VERIFY_ERROR =
  "Chưa xác thực được mã. Bạn kiểm tra lại hoặc yêu cầu mã mới nhé.";
const GENERIC_OAUTH_ERROR = "Chưa mở được trang đăng nhập Google. Bạn thử lại sau nhé.";

function readField(formData: FormData, name: string, maxLength = 512): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

async function passRateLimit(): Promise<boolean> {
  try {
    const requestHeaders = await headers();
    const ip = clientIpFromHeaders(requestHeaders);
    return checkAuthRateLimit(authRateLimiter, ip).allowed;
  } catch (error) {
    console.error("auth.rate_limit_error", error instanceof Error ? error.name : "unknown");
    return false;
  }
}

async function getAuthClient(): Promise<Awaited<ReturnType<typeof createSupabaseServerClient>>> {
  try {
    return await createSupabaseServerClient();
  } catch (error) {
    console.error("auth.client_error", error instanceof Error ? error.name : "unknown");
    return null;
  }
}

/**
 * Action gộp gửi mã và xác thực mã email (P3-01) để form chỉ cần một
 * `useActionState`. `intent`/`mode` chỉ chọn nhánh luồng — không mang quyền:
 * role luôn do trigger `handle_new_user` gán `reader`, không nhận từ form.
 */
export async function submitEmailAuth(
  previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const rawEmail = readField(formData, "email", 320);
  const fallbackEmail = rawEmail.slice(0, 254) || (previousState.email ?? "");
  const requestedStage = readField(formData, "stage", 8) === "otp" ? "otp" : "email";
  const requestedNext = readField(formData, "next", 600);
  const next = safeNextPath(
    requestedNext || previousState.next || STUDIO_HOME_PATH,
  );

  if (!(await passRateLimit())) {
    return {
      status: "error",
      stage: requestedStage,
      field: "form",
      message: RATE_LIMIT_MESSAGE,
      email: fallbackEmail,
      next,
    };
  }

  const intent = readField(formData, "intent", 16) === "verify" ? "verify" : "send";
  const mode = readField(formData, "mode", 16) === "signup" ? "signup" : "login";
  const email = parseAuthEmail(rawEmail);
  if (!email) {
    return {
      status: "error",
      stage: "email",
      field: "email",
      message: EMAIL_ERROR_MESSAGE,
      email: fallbackEmail,
      next,
    };
  }

  if (intent === "verify") {
    const token = parseAuthOtp(readField(formData, "token", 16));
    if (!token) {
      return {
        status: "error",
        stage: "otp",
        field: "token",
        message: TOKEN_ERROR_MESSAGE,
        email,
        next,
      };
    }
    const supabase = await getAuthClient();
    if (!supabase) {
      return {
        status: "error",
        stage: "otp",
        field: "form",
        message: CONFIG_ERROR_MESSAGE,
        email,
        next,
      };
    }
    let verifyError: AuthErrorLike | null = null;
    try {
      const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
      verifyError = error ?? null;
    } catch (error) {
      console.error("auth.verify_otp_failed", error instanceof Error ? error.name : "unknown");
      return {
        status: "error",
        stage: "otp",
        field: "token",
        message: GENERIC_VERIFY_ERROR,
        email,
        next,
      };
    }
    if (verifyError) {
      const mapped = mapAuthError(verifyError, "verify");
      return {
        status: "error",
        stage: "otp",
        field: mapped.field,
        message: mapped.message,
        email,
        next,
      };
    }
    redirect(next);
  }

  const supabase = await getAuthClient();
  if (!supabase) {
    return {
      status: "error",
      stage: requestedStage,
      field: "form",
      message: CONFIG_ERROR_MESSAGE,
      email,
      next,
    };
  }

  try {
    const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: mode === "signup",
        emailRedirectTo: buildAuthCallbackUrl(NEXT_PUBLIC_SITE_URL, next),
      },
    });
    if (error) {
      const mapped = mapAuthError(error, mode === "signup" ? "send-signup" : "send-login");
      return {
        status: "error",
        stage: requestedStage,
        field: mapped.field,
        message: mapped.message,
        email,
        next,
      };
    }
  } catch (error) {
    console.error("auth.send_otp_failed", error instanceof Error ? error.name : "unknown");
    return {
      status: "error",
      stage: requestedStage,
      field: "form",
      message: GENERIC_SEND_ERROR,
      email,
      next,
    };
  }

  return {
    status: "sent",
    stage: "otp",
    email,
    next,
    message: `Mình đã gửi mã xác nhận 6 số tới ${email}. Bạn kiểm tra hộp thư (cả mục rác) rồi nhập mã bên dưới nhé.`,
  };
}

/** Bắt đầu OAuth Google: trả URL Supabase (cùng origin project) rồi redirect. */
export async function startGoogleOAuth(
  previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const requestedNext = readField(formData, "next", 600);
  const next = safeNextPath(requestedNext || previousState.next || STUDIO_HOME_PATH);

  if (!(await passRateLimit())) {
    return { status: "error", field: "form", message: RATE_LIMIT_MESSAGE, next };
  }

  const config = getSupabasePublicConfig();
  const supabase = await getAuthClient();
  if (!config || !supabase) {
    return { status: "error", field: "form", message: CONFIG_ERROR_MESSAGE, next };
  }

  let oauthUrl: string;
  try {
    const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: buildAuthCallbackUrl(NEXT_PUBLIC_SITE_URL, next),
        skipBrowserRedirect: true,
      },
    });
    if (error || !data?.url) {
      const mapped = mapAuthError(error, "oauth");
      return { status: "error", field: mapped.field, message: mapped.message, next };
    }
    oauthUrl = data.url;
  } catch (error) {
    console.error("auth.oauth_start_failed", error instanceof Error ? error.name : "unknown");
    return { status: "error", field: "form", message: GENERIC_OAUTH_ERROR, next };
  }

  let parsed: URL;
  try {
    parsed = new URL(oauthUrl);
    const expectedOrigin = new URL(config.url).origin;
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      parsed.origin !== expectedOrigin
    ) {
      return { status: "error", field: "form", message: GENERIC_OAUTH_ERROR, next };
    }
  } catch {
    return { status: "error", field: "form", message: GENERIC_OAUTH_ERROR, next };
  }

  redirect(parsed.toString());
}

/** Đăng xuất: xoá phiên Supabase (cookie HTTP-only qua `setAll`) rồi về trang chủ. */
export async function signOutAction(): Promise<void> {
  const supabase = await getAuthClient();
  if (supabase) {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) console.error("auth.sign_out_failed", error.code ?? error.name ?? "unknown");
    } catch (error) {
      console.error("auth.sign_out_failed", error instanceof Error ? error.name : "unknown");
    }
  }
  redirect("/");
}
