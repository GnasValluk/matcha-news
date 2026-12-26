import type { AuthFormField } from "./types";

export type AuthErrorContext = "send-login" | "send-signup" | "verify" | "oauth";

/** Hình dạng tối thiểu của lỗi Supabase Auth — chỉ đọc mã/status, không lộ message thô. */
export interface AuthErrorLike {
  name?: string | null;
  code?: string | null;
  status?: number | null;
  message?: string | null;
}

export interface AuthErrorResult {
  message: string;
  field: AuthFormField;
}

const RATE_LIMIT_CODES = new Set([
  "over_email_send_rate_limit",
  "over_request_rate_limit",
  "over_sms_send_rate_limit",
  "rate_limit_exceeded",
  "too_many_requests",
]);

const OTP_INVALID_CODES = new Set([
  "otp_expired",
  "invalid_otp",
  "expired_token",
  "bad_code_verifier",
  "invalid_grant",
  "token_expired",
  "invalid_token",
]);

const MISSING_ACCOUNT_CODES = new Set(["otp_disabled", "signup_disabled", "user_not_found"]);
const EXISTING_ACCOUNT_CODES = new Set([
  "user_already_exists",
  "email_exists",
  "email_already_registered",
]);

function codeOf(error: AuthErrorLike | null | undefined): string {
  return (error?.code ?? "").trim().toLowerCase();
}

/**
 * Đổi lỗi Supabase Auth thành thông báo tiếng Việt thân thiện.
 * Không bao giờ trả `error.message` thô (tránh lộ chi tiết nội bộ/DB).
 */
export function mapAuthError(
  error: AuthErrorLike | null | undefined,
  context: AuthErrorContext,
): AuthErrorResult {
  const code = codeOf(error);
  const status = error?.status ?? null;

  if (status === 429 || RATE_LIMIT_CODES.has(code)) {
    return {
      message: "Hệ thống vừa gửi thư cho email này. Bạn chờ vài phút rồi thử lại nhé.",
      field: "email",
    };
  }

  if (context === "verify") {
    if (OTP_INVALID_CODES.has(code) || status === 403 || status === 401) {
      return {
        message: "Mã xác nhận không đúng hoặc đã hết hạn. Bạn kiểm tra lại hoặc yêu cầu mã mới nhé.",
        field: "token",
      };
    }
    return {
      message: "Chưa xác thực được mã. Bạn kiểm tra lại hoặc yêu cầu mã mới nhé.",
      field: "token",
    };
  }

  if (context === "oauth") {
    if (code === "provider_disabled" || code === "oauth_provider_not_supported") {
      return {
        message: "Đăng nhập Google chưa được bật trên môi trường này.",
        field: "form",
      };
    }
    return {
      message: "Chưa mở được trang đăng nhập Google. Bạn thử lại sau nhé.",
      field: "form",
    };
  }

  if (code === "email_address_invalid" || code === "validation_failed") {
    return { message: "Email chưa đúng định dạng — ví dụ ban@vidu.vn.", field: "email" };
  }

  if (context === "send-login" && MISSING_ACCOUNT_CODES.has(code)) {
    return {
      message: "Không gửi được mã cho email này. Bạn kiểm tra lại email hoặc chuyển sang Đăng ký nhé.",
      field: "email",
    };
  }

  if (context === "send-signup" && EXISTING_ACCOUNT_CODES.has(code)) {
    return {
      message:
        "Không gửi được mã cho email này. Nếu đã có tài khoản, bạn dùng trang Đăng nhập để nhận mã mới nhé.",
      field: "email",
    };
  }

  if (context === "send-signup") {
    return {
      message: "Chưa gửi được mã xác nhận. Bạn thử lại sau ít phút nhé.",
      field: "form",
    };
  }

  return {
    message: "Chưa gửi được mã xác nhận. Bạn thử lại sau ít phút nhé.",
    field: "form",
  };
}
