"use client";

import NextLink from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { IconMenu, IconPlus } from "@/components/ui/icons";
import { IconButton } from "@/components/ui/icon-button";
import { findActiveStudioHref, findStudioNavItemByHref } from "@/features/studio/nav-active";
import type { StudioNavGroup, StudioViewer } from "@/features/studio/types";

// Drawer Radix Dialog nạp lười ở lần mở đầu tiên để giảm JS ban đầu của /studio.
const StudioDrawer = dynamic(
  () => import("./studio-drawer").then((mod) => mod.StudioDrawer),
  { ssr: false },
);

export interface StudioMobileBarProps {
  groups: readonly StudioNavGroup[];
  viewer: StudioViewer;
  /** Chỉ truyền khi vai trò được phép tạo bài (server đã kiểm tra bằng `can()`). */
  quickCreateHref?: string;
}

/**
 * Thanh trên cùng cho mobile/tablet (<1024px): mở drawer điều hướng, hiện mục
 * đang xem và lối tắt "Viết bài" (ưu tiên viết trên mobile).
 */
export function StudioMobileBar({ groups, viewer, quickCreateHref }: StudioMobileBarProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const activeHref = findActiveStudioHref(pathname, groups);
  const activeItem = findStudioNavItemByHref(groups, activeHref);
  const openMenu = () => {
    setMounted(true);
    setOpen(true);
  };

  return (
    <header className="sticky top-0 z-[var(--z-header)] flex items-center justify-between gap-2 border-b border-line bg-page px-3 py-2 md:px-6 lg:hidden">
      <div className="flex min-w-0 items-center gap-1">
        <IconButton
          aria-label="Mở điều hướng Studio"
          aria-haspopup="dialog"
          aria-expanded={open}
          variant="ghost"
          onClick={openMenu}
        >
          <IconMenu />
        </IconButton>
        <p className="min-w-0 truncate font-sans text-ui font-semibold text-ink">
          <span className="text-muted">Studio · </span>
          {activeItem?.label ?? "Matcha @ News"}
        </p>
      </div>
      {quickCreateHref ? (
        <NextLink
          href={quickCreateHref}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] bg-matcha px-3.5 font-sans text-caption font-semibold text-on-matcha shadow-[var(--shadow-print)] hover:bg-matcha-hover"
        >
          <IconPlus size={18} aria-hidden="true" />
          Viết bài
        </NextLink>
      ) : null}
      {mounted ? (
        <StudioDrawer open={open} onOpenChange={setOpen} groups={groups} viewer={viewer} />
      ) : null}
    </header>
  );
}
