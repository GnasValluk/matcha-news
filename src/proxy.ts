import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { decideStudioGuard } from "@/features/auth/guard";
import { isStudioPath } from "@/features/auth/paths";
import { taxonomyPagedPath } from "@/features/taxonomy/rewrite";
import { resolveSeoRedirect } from "@/lib/seo/redirects";
import {
  AUTH_NO_STORE_HEADERS,
  buildSupabaseCookieOptions,
  getSupabasePublicConfig,
} from "@/lib/supabase/config";

function withNoStore(response: NextResponse): NextResponse {
  for (const [key, value] of Object.entries(AUTH_NO_STORE_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

/**
 * Guard `/studio/*` (P3-01): refresh phiên Supabase qua cookie HTTP-only, xác
 * minh user bằng `auth.getUser()` rồi đọc `profiles.role` từ DB (RLS tự đọc hồ
 * sơ mình). Chưa đăng nhập → `/dang-nhap?next=...`; role dưới contributor →
 * `/dang-nhap?loi=khong-du-quyen`; không có route studio nào render khi thiếu
 * quyền. Layout `/studio` và từng Server Action vẫn kiểm tra lại lần nữa.
 */
async function guardStudioRequest(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const nextPath = `${pathname}${search}`;
  const config = getSupabasePublicConfig();
  if (!config) {
    const decision = decideStudioGuard({
      configured: false,
      user: null,
      role: null,
      nextPath,
    });
    if (decision.action === "redirect") {
      return withNoStore(NextResponse.redirect(new URL(decision.location, request.url)));
    }
    return withNoStore(NextResponse.next());
  }

  let response = NextResponse.next({ request });
  let authHeaders: Record<string, string> = {};
  let user: { id: string } | null = null;
  let role: unknown = null;
  try {
    const cookieOptions = buildSupabaseCookieOptions();
    const supabase = createServerClient(config.url, config.anonKey, {
      cookieOptions,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headersToSet) => {
          authHeaders = headersToSet ?? {};
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, { ...options, ...cookieOptions });
          }
          for (const [key, value] of Object.entries(authHeaders)) {
            response.headers.set(key, value);
          }
        },
      },
    });

    const { data, error } = await supabase.auth.getUser();
    if (!error && data?.user) {
      user = { id: data.user.id };
      const profileResult = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();
      if (!profileResult.error && profileResult.data) {
        role = (profileResult.data as { role?: unknown }).role;
      }
    }
  } catch (error) {
    console.error("auth.proxy_session_error", error instanceof Error ? error.name : "unknown");
    user = null;
    role = null;
  }

  const decision = decideStudioGuard({ configured: true, user, role, nextPath });
  if (decision.action === "redirect") {
    const redirectResponse = NextResponse.redirect(new URL(decision.location, request.url));
    for (const cookie of response.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    for (const [key, value] of Object.entries(authHeaders)) {
      redirectResponse.headers.set(key, value);
    }
    return withNoStore(redirectResponse);
  }
  return withNoStore(response);
}

/**
 * - `/studio/*`: auth guard + role guard (P3-01).
 * - `/bai-viet/*`: tra `seo_redirects` cho slug cũ và trả **301** thật (P3-06)
 *   trước khi trang render; không có redirect → đi tiếp bình thường.
 * - `/chu-de`, `/tag`, `/tac-gia`: rewrite nội bộ `?page=N` sang `/trang/N`;
 *   URL trình duyệt và canonical giữ nguyên dạng query. Trang 1/giá trị lỗi
 *   không rewrite.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const pathname = request.nextUrl.pathname;
  if (isStudioPath(pathname)) {
    return guardStudioRequest(request);
  }

  if (pathname.startsWith("/bai-viet/")) {
    const redirect = await resolveSeoRedirect(pathname);
    if (redirect) {
      return NextResponse.redirect(new URL(redirect.toPath, request.url), redirect.statusCode);
    }
    return NextResponse.next();
  }

  const target = taxonomyPagedPath(pathname, request.nextUrl.searchParams.get("page"));
  if (!target) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = target;
  url.searchParams.delete("page");
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: [
    "/chu-de/:path*",
    "/tag/:path*",
    "/tac-gia/:path*",
    "/studio/:path*",
    "/bai-viet/:path*",
  ],
};
