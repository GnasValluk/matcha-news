/**
 * Xác định mục Studio đang active từ pathname (P3-02).
 * Thuần TypeScript, dùng được ở client (sidebar/topbar) và test.
 */
import type { StudioNavGroup, StudioNavItem } from "./types";

function normalisePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.replace(/\/+$/, "") || "/";
  }
  return pathname;
}

export function isStudioNavHrefActive(pathname: string, href: string): boolean {
  const path = normalisePathname(pathname);
  if (href === "/studio") return path === "/studio";
  return path === href || path.startsWith(`${href}/`);
}

/**
 * Mục khớp dài nhất thắng: `/studio/bai-viet/moi` là "Viết bài mới",
 * không đồng thời active "Bài viết"; `/studio/bai-viet/abc` vẫn thuộc "Bài viết".
 */
export function findActiveStudioHref(
  pathname: string | null | undefined,
  groups: readonly StudioNavGroup[],
): string | null {
  if (!pathname) return null;
  let best: string | null = null;
  for (const group of groups) {
    for (const item of group.items) {
      if (!isStudioNavHrefActive(pathname, item.href)) continue;
      if (best === null || item.href.length > best.length) best = item.href;
    }
  }
  return best;
}

export function findStudioNavItemByHref(
  groups: readonly StudioNavGroup[],
  href: string | null,
): StudioNavItem | null {
  if (!href) return null;
  for (const group of groups) {
    for (const item of group.items) {
      if (item.href === href) return item;
    }
  }
  return null;
}
