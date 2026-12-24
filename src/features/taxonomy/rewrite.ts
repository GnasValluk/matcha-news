/**
 * Quy tắc rewrite `?page=N` của trang taxonomy sang route nội bộ dạng đường dẫn
 * (P2-06) để trang phân trang vẫn là ISR thay vì dynamic vì `searchParams`.
 *
 * URL người dùng/canonical vẫn là `/chu-de/{slug}?page=N`, proxy chỉ rewrite nội bộ
 * thành `/chu-de/{slug}/trang/N`. Trang 1 và giá trị `page` không hợp lệ giữ nguyên.
 */
const TAXONOMY_BASE_PATH = /^\/(chu-de|tag|tac-gia)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PAGE_PATTERN = /^[1-9]\d{0,9}$/;

export function taxonomyPagedPath(
  pathname: string,
  pageParam: string | null | undefined,
): string | null {
  if (!TAXONOMY_BASE_PATH.test(pathname)) return null;
  if (typeof pageParam !== "string" || !PAGE_PATTERN.test(pageParam)) return null;
  if (pageParam === "1") return null;
  return `${pathname}/trang/${pageParam}`;
}
