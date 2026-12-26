import type { Metadata } from "next";
import { AuthPageView } from "@/features/auth/auth-page-view";
import { buildAuthPageMetadata } from "@/features/auth/metadata";
import { getClientEnv } from "@/lib/env";

/** Trang đăng nhập tĩnh ISR (noindex, nofollow) — `next`/`loi` đọc ở client. */
export const revalidate = 3600;

export function generateMetadata(): Metadata {
  const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
  return buildAuthPageMetadata({ kind: "login", siteUrl: NEXT_PUBLIC_SITE_URL });
}

export default function DangNhapPage() {
  return <AuthPageView kind="login" />;
}
