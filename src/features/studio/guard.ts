/**
 * Guard server-side theo từng mục Studio (lớp bổ sung sau layout + proxy).
 * Người dùng đã đăng nhập nhưng thiếu quyền được đưa về Tổng quan kèm thông báo.
 */
import { redirect } from "next/navigation";
import type { AuthActor } from "@/features/auth/permissions";
import { canAccessStudioSection, STUDIO_FORBIDDEN_PATH } from "./sections";
import type { StudioSectionKey } from "./types";

export function guardStudioSection(actor: AuthActor, key: StudioSectionKey): void {
  if (!canAccessStudioSection(actor, key)) redirect(STUDIO_FORBIDDEN_PATH);
}
