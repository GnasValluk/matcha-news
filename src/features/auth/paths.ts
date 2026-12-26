/**
 * Đường dẫn + kiểm tra `next` an toàn cho luồng auth (P3-01).
 * Mọi redirect sau đăng nhập chỉ nhận đường dẫn nội bộ (`/...`), chặn open
 * redirect (`//evil.com`, `/\evil.com`, URL tuyệt đối, vòng lặp về trang auth).
 */
export const LOGIN_PATH = "/dang-nhap";
export const SIGNUP_PATH = "/dang-ky";
export const AUTH_CALLBACK_PATH = "/auth/callback";
export const STUDIO_HOME_PATH = "/studio";
export const AUTH_NEXT_MAX_LENGTH = 512;

function isAuthLoopPath(pathname: string): boolean {
  return (
    pathname === LOGIN_PATH ||
    pathname === SIGNUP_PATH ||
    pathname === AUTH_CALLBACK_PATH ||
    pathname.startsWith("/auth/")
  );
}

/** Chuẩn hoá `next` về đường dẫn nội bộ an toàn; giá trị xấu trả về `fallback`. */
export function safeNextPath(input: unknown, fallback: string = STUDIO_HOME_PATH): string {
  if (typeof input !== "string") return fallback;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > AUTH_NEXT_MAX_LENGTH) return fallback;
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(trimmed)) return fallback;

  try {
    const base = "https://matchanews.invalid";
    const url = new URL(trimmed, base);
    if (url.origin !== base) return fallback;
    if (!url.pathname.startsWith("/") || url.pathname.startsWith("//")) return fallback;
    if (/%2f|%5c/i.test(url.pathname)) return fallback;
    if (isAuthLoopPath(url.pathname)) return fallback;
    return `${url.pathname}${url.search}`;
  } catch {
    return fallback;
  }
}

export function isStudioPath(pathname: string): boolean {
  return pathname === STUDIO_HOME_PATH || pathname.startsWith(`${STUDIO_HOME_PATH}/`);
}

/** `/dang-nhap?next=...&loi=...` — dùng cho proxy/layout/callback khi cần đưa về đăng nhập. */
export function buildLoginHref(next?: unknown, errorCode?: string): string {
  const params = new URLSearchParams();
  params.set("next", safeNextPath(next));
  if (errorCode) params.set("loi", errorCode);
  return `${LOGIN_PATH}?${params.toString()}`;
}

/** Link chuyển giữa đăng nhập/đăng ký, giữ `next` nếu khác mặc định. */
export function buildAuthPageHref(
  path: typeof LOGIN_PATH | typeof SIGNUP_PATH,
  next?: unknown,
): string {
  const safe = safeNextPath(next);
  if (safe === STUDIO_HOME_PATH) return path;
  return `${path}?next=${encodeURIComponent(safe)}`;
}

/** `emailRedirectTo` / `redirectTo` gửi Supabase — luôn dựng từ site origin cấu hình. */
export function buildAuthCallbackUrl(siteOrigin: string, next?: unknown): string {
  const origin = siteOrigin.replace(/\/+$/, "");
  return `${origin}${AUTH_CALLBACK_PATH}?next=${encodeURIComponent(safeNextPath(next))}`;
}
