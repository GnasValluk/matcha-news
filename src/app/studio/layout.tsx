import type { Metadata } from "next";
import { StudioMobileBar } from "@/components/studio/studio-mobile-bar";
import { StudioSidebar } from "@/components/studio/studio-sidebar";
import { STUDIO_HOME_PATH } from "@/features/auth/paths";
import { can } from "@/features/auth/permissions";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { buildStudioViewer } from "@/features/studio/model";
import { buildStudioNav } from "@/features/studio/sections";

/** Studio luôn render động, không cache, không index (P3-01/P3-02). */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Studio",
  robots: { index: false, follow: false },
};

/**
 * Guard server-side cho toàn bộ `/studio/*` (lớp thứ hai sau proxy): cần phiên
 * Supabase hợp lệ + role đọc từ `profiles` từ contributor trở lên. Chưa đăng
 * nhập → `/dang-nhap`; role không đủ → `/dang-nhap?loi=khong-du-quyen`.
 *
 * Shell Studio (P3-02): sidebar cố định (tablet thu gọn icon, mobile ẩn) +
 * thanh mobile kèm drawer điều hướng nạp lười. Điều hướng được lọc bằng `can()`
 * theo vai trò thật của phiên; mỗi route vẫn tự guard lại ở server.
 */
export default async function StudioLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await requireStudioUser(STUDIO_HOME_PATH);
  const actor = toAuthActor(user);
  const viewer = buildStudioViewer(user);
  const groups = buildStudioNav(actor);
  const quickCreateHref = can(actor, "post:create") ? "/studio/bai-viet/moi" : undefined;

  return (
    <div className="studio-shell bg-page text-ink">
      <StudioSidebar groups={groups} viewer={viewer} />
      <div className="min-w-0">
        <StudioMobileBar groups={groups} viewer={viewer} quickCreateHref={quickCreateHref} />
        {children}
      </div>
    </div>
  );
}
