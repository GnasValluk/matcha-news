import type { Metadata } from "next";
import { STUDIO_HOME_PATH } from "@/features/auth/paths";
import { requireStudioUser } from "@/features/auth/session";

/** Studio luôn render động, không cache, không index (P3-01). */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Studio",
  robots: { index: false, follow: false },
};

/**
 * Guard server-side cho toàn bộ `/studio/*` (lớp thứ hai sau proxy): cần phiên
 * Supabase hợp lệ + role đọc từ `profiles` từ contributor trở lên. Chưa đăng
 * nhập → `/dang-nhap`; role không đủ → `/dang-nhap?loi=khong-du-quyen`.
 */
export default async function StudioLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requireStudioUser(STUDIO_HOME_PATH);
  return <div className="min-h-dvh bg-page text-ink">{children}</div>;
}
