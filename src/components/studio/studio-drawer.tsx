"use client";

import NextLink from "next/link";
import { Sheet, SheetClose, SheetContent } from "@/components/ui/sheet";
import type { StudioNavGroup, StudioViewer } from "@/features/studio/types";
import { StudioNavList } from "./studio-nav-list";

export interface StudioDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: readonly StudioNavGroup[];
  viewer: StudioViewer;
}

/**
 * Drawer điều hướng Studio cho mobile — nạp lười ở lần mở đầu tiên để Radix
 * Dialog không nằm trong JS ban đầu. Bẫy focus/Esc/trả focus do `Sheet` đảm nhiệm.
 */
export function StudioDrawer({ open, onOpenChange, groups, viewer }: StudioDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        title="Matcha @ News Studio"
        description={`${viewer.displayName} · ${viewer.roleLabel}`}
        closeLabel="Đóng điều hướng Studio"
      >
        <div className="on-inverse rounded-[var(--radius-md)] bg-[var(--color-inverse-surface)] p-3 text-[var(--color-on-inverse)]">
          <StudioNavList
            groups={groups}
            variant="drawer"
            onNavigate={() => onOpenChange(false)}
          />
        </div>

        <div className="mt-4 space-y-1 border-t border-line pt-4">
          {viewer.email ? (
            <p className="px-2 font-sans text-caption break-all text-muted">{viewer.email}</p>
          ) : null}
          <SheetClose asChild>
            <NextLink
              href="/"
              className="inline-flex min-h-11 items-center rounded-[var(--radius-sm)] px-2 font-sans text-ui font-medium text-ink underline decoration-[1.5px] underline-offset-4 hover:text-matcha"
            >
              Về trang chủ Matcha @ News
            </NextLink>
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}
