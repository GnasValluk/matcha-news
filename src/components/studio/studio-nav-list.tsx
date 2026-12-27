"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui/cn";
import { findActiveStudioHref } from "@/features/studio/nav-active";
import type { StudioNavGroup } from "@/features/studio/types";
import { StudioIcon } from "./studio-icon";

export type StudioNavVariant = "sidebar" | "drawer";

export interface StudioNavListProps {
  groups: readonly StudioNavGroup[];
  /** `sidebar`: nhãn ẩn ở tablet (chỉ icon); `drawer`: luôn hiện đủ nhãn. */
  variant?: StudioNavVariant;
  /** Gọi khi bấm một mục (drawer dùng để đóng Sheet sau khi điều hướng). */
  onNavigate?: () => void;
  className?: string;
}

/**
 * Danh sách điều hướng Studio đã lọc quyền ở server; lá client chỉ đánh dấu
 * mục đang xem bằng `aria-current="page"` theo `usePathname`.
 */
export function StudioNavList({
  groups,
  variant = "sidebar",
  onNavigate,
  className,
}: StudioNavListProps) {
  const pathname = usePathname();
  const activeHref = findActiveStudioHref(pathname, groups);
  const isSidebar = variant === "sidebar";

  if (groups.length === 0) {
    return (
      <p
        className={cn(
          "rounded-[var(--radius-sm)] px-3 py-2 font-sans text-caption text-[var(--color-on-inverse-muted)]",
          className,
        )}
      >
        Tài khoản của bạn chưa có mục làm việc nào trong Studio.
      </p>
    );
  }

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {groups.map((group) => (
        <nav key={group.id} aria-label={group.label} className="studio-nav-group">
          <p className={cn("studio-nav-group-label", isSidebar && "hidden lg:block")}>
            {group.label}
          </p>
          <ul className={cn("mt-1 space-y-0.5", isSidebar && "lg:mt-1.5")}>
            {group.items.map((item) => {
              const active = item.href === activeHref;
              return (
                <li key={item.key}>
                  <NextLink
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    aria-label={item.label}
                    title={isSidebar ? item.label : undefined}
                    onClick={onNavigate}
                    className={cn("studio-nav-link", isSidebar && "justify-center lg:justify-start")}
                  >
                    <StudioIcon name={item.icon} size={20} className="studio-nav-icon" />
                    <span className={cn("studio-nav-label min-w-0 truncate", isSidebar && "hidden lg:inline")}>
                      {item.label}
                    </span>
                  </NextLink>
                </li>
              );
            })}
          </ul>
        </nav>
      ))}
    </div>
  );
}
