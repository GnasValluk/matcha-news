import type { UserRole } from "./roles";

export type AuthPageKind = "login" | "signup";

export type AuthFormField = "email" | "token" | "form";

export type AuthEmailStage = "email" | "otp";

/** Trạng thái trả về từ Server Action cho `useActionState` — chỉ dữ liệu thuần. */
export interface AuthActionState {
  status: "idle" | "sent" | "error";
  /** Bước UI của luồng email: nhập email hay nhập mã 6 số. */
  stage?: AuthEmailStage;
  message?: string;
  field?: AuthFormField;
  email?: string;
  next?: string;
}

export const AUTH_ACTION_INITIAL_STATE: AuthActionState = { status: "idle" };

/** Hồ sơ tối thiểu đã xác thực — dựng từ `auth.getUser()` + `profiles` ở server. */
export interface AuthProfile {
  id: string;
  role: UserRole;
  username: string;
  displayName: string;
  slug: string;
}
