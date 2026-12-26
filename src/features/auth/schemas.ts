import { z } from "zod";

export const AUTH_EMAIL_MAX_LENGTH = 254;
export const AUTH_OTP_LENGTH = 6;

const emailFormat = z.email();
const otpFormat = z.string().regex(/^\d{6}$/);

/** Trim + lowercase rồi kiểm định dạng email bằng Zod; sai trả `null`. */
export function parseAuthEmail(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const normalized = input.trim().toLowerCase();
  if (!normalized || normalized.length > AUTH_EMAIL_MAX_LENGTH) return null;
  return emailFormat.safeParse(normalized).success ? normalized : null;
}

/** Mã OTP email mặc định của Supabase: đúng 6 chữ số. */
export function parseAuthOtp(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const normalized = input.trim();
  return otpFormat.safeParse(normalized).success ? normalized : null;
}
