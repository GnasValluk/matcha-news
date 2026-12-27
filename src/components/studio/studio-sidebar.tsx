import NextLink from "next/link";
import { IconArrowRight, IconLogout } from "@/components/ui/icons";
import { signOutAction } from "@/features/auth/actions";
import type { StudioNavGroup, StudioViewer } from "@/features/studio/types";
import { StudioNavList } from "./studio-nav-list";

export interface StudioSidebarProps {
  groups: readonly StudioNavGroup[];
  viewer: StudioViewer;
}

/**
 * Sidebar cố định của Studio (server component):
 * - Desktop (≥1024px): đủ nhãn + nhóm + tài khoản + đăng xuất.
 * - Tablet (768–1023px): thu gọn còn icon (nhãn vẫn đọc được qua `aria-label`).
 * - Mobile (<768px): ẩn; dùng `StudioMobileBar` + drawer.
 * Nền đảo dùng cặp token inverse để đúng contrast ở cả Quán đêm.
 */
export function StudioSidebar({ groups, viewer }: StudioSidebarProps) {
  return (
    <aside className="studio-sidebar on-inverse hidden flex-col bg-[var(--color-inverse-surface)] px-3 py-4 text-[var(--color-on-inverse)] md:flex">
      <NextLink
        href="/studio"
        aria-label="Matcha @ News — Tổng quan Studio"
        className="flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-sm)] px-2 lg:justify-start lg:px-3"
      >
        <span
          aria-hidden="true"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-on-inverse-accent)] font-heading text-h4 text-[var(--color-inverse-surface)]"
        >
          @
        </span>
        <span className="studio-sidebar-detail hidden min-w-0 flex-col lg:flex">
          <span className="truncate font-heading text-h4 text-[var(--color-on-inverse)]">
            Matcha @ News
          </span>
          <span className="font-sans text-caption text-[var(--color-on-inverse-muted)]">Studio</span>
        </span>
      </NextLink>

      <div className="mt-5 min-h-0 flex-1">
        <StudioNavList groups={groups} variant="sidebar" />
      </div>

      <div className="studio-sidebar-detail mt-5 border-t border-[color-mix(in_srgb,var(--color-on-inverse)_16%,transparent)] pt-4">
        <p className="truncate px-3 font-sans text-ui font-semibold text-[var(--color-on-inverse)]">
          {viewer.displayName}
        </p>
        <p className="mt-0.5 px-3 font-sans text-caption text-[var(--color-on-inverse-muted)]">
          {viewer.roleLabel}
        </p>
        {viewer.email ? (
          <p className="mt-0.5 truncate px-3 font-sans text-caption text-[var(--color-on-inverse-muted)]">
            {viewer.email}
          </p>
        ) : null}
        <div className="mt-3 flex flex-col gap-1">
          <NextLink
            href="/"
            className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] px-3 font-sans text-caption font-medium text-[var(--color-on-inverse)] hover:bg-[color-mix(in_srgb,var(--color-on-inverse)_12%,transparent)]"
          >
            <IconArrowRight size={18} aria-hidden="true" />
            Về trang chủ
          </NextLink>
          <form action={signOutAction}>
            <button
              type="submit"
              className="inline-flex min-h-10 w-full items-center gap-2 rounded-[var(--radius-sm)] px-3 text-left font-sans text-caption font-medium text-[var(--color-on-inverse)] hover:bg-[color-mix(in_srgb,var(--color-on-inverse)_12%,transparent)]"
            >
              <IconLogout size={18} aria-hidden="true" />
              Đăng xuất
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
