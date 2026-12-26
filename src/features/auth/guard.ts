import { buildLoginHref, safeNextPath } from "./paths";
import { canAccessStudio } from "./permissions";
import { isUserRole } from "./roles";

/**
 * Quyết định thuần cho route guard `/studio/*` (proxy) — tách khỏi Supabase/Next
 * để test ma trận đầy đủ. Không tin role từ cookie/header: caller phải truyền
 * role đọc từ `profiles` server-side.
 */
export interface StudioGuardInput {
  /** Supabase public env có sẵn hay không. */
  configured: boolean;
  user: { id: string } | null;
  role: unknown;
  /** Đường dẫn hiện tại (kèm query) để quay lại sau đăng nhập. */
  nextPath: string;
}

export type StudioGuardDecision =
  | { action: "allow" }
  | { action: "redirect"; location: string };

export function decideStudioGuard(input: StudioGuardInput): StudioGuardDecision {
  const nextPath = safeNextPath(input.nextPath);
  if (!input.configured) {
    return { action: "redirect", location: buildLoginHref(nextPath, "cau-hinh") };
  }
  if (!input.user) {
    return { action: "redirect", location: buildLoginHref(nextPath) };
  }
  const role = isUserRole(input.role) ? input.role : null;
  if (!role || !canAccessStudio({ id: input.user.id, role })) {
    return { action: "redirect", location: buildLoginHref(nextPath, "khong-du-quyen") };
  }
  return { action: "allow" };
}

/** Loại `type` Supabase được phép dùng ở callback đăng nhập (không nhận recovery/invite ngoài phạm vi). */
export const AUTH_CALLBACK_OTP_TYPES = ["magiclink", "signup", "email"] as const;
export type AuthCallbackOtpType = (typeof AUTH_CALLBACK_OTP_TYPES)[number];

export function parseAuthCallbackOtpType(value: unknown): AuthCallbackOtpType | null {
  return typeof value === "string" &&
    (AUTH_CALLBACK_OTP_TYPES as readonly string[]).includes(value)
    ? (value as AuthCallbackOtpType)
    : null;
}
