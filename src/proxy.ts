import { NextResponse, type NextRequest } from "next/server";
import { taxonomyPagedPath } from "@/features/taxonomy/rewrite";

/**
 * Rewrite nội bộ `?page=N` của `/chu-de/[slug]`, `/tag/[slug]`, `/tac-gia/[slug]`
 * sang route phân trang tĩnh/ISR (`/trang/N`); URL trình duyệt và canonical giữ
 * nguyên dạng query. Trang 1/giá trị lỗi không rewrite.
 */
export function proxy(request: NextRequest): NextResponse {
  const target = taxonomyPagedPath(
    request.nextUrl.pathname,
    request.nextUrl.searchParams.get("page"),
  );
  if (!target) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = target;
  url.searchParams.delete("page");
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/chu-de/:path*", "/tag/:path*", "/tac-gia/:path*"],
};
