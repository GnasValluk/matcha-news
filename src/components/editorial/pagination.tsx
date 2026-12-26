/**
 * Phân trang crawl được (P2-06): link thật `?page=N`, trang 1 không kèm `page`,
 * nút hiện tại có `aria-current="page"`. Không dùng infinite scroll hay JS.
 */
import NextLink from "next/link";
import { cn } from "@/components/ui/cn";
import { IconChevronRight } from "@/components/ui/icons";
import { buildPageHref } from "@/lib/pagination";

export type PaginationItem = number | "ellipsis";

export interface PaginationProps {
  page: number;
  totalPages: number;
  /** Đường dẫn gốc không query, ví dụ `/chu-de/cong-nghe`. */
  basePath: string;
  label?: string;
  className?: string;
}

const LINK_CLASS =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-sheet px-3 font-sans text-ui text-ink no-underline hover:border-matcha hover:text-matcha motion-safe:transition-colors";
const DISABLED_CLASS =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-sunk px-3 font-sans text-ui text-muted";
const CURRENT_CLASS =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-sm)] border border-matcha bg-matcha px-3 font-sans text-ui font-semibold text-on-matcha";

/** Dãy trang hiển thị: đủ khi ≤ 7 trang, còn lại rút gọn quanh trang hiện tại. */
export function buildPaginationItems(page: number, totalPages: number): PaginationItem[] {
  const total = Math.max(1, Math.trunc(totalPages));
  const current = Math.min(Math.max(1, Math.trunc(page)), total);
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);

  const items: PaginationItem[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) items.push("ellipsis");
  for (let number = start; number <= end; number += 1) items.push(number);
  if (end < total - 1) items.push("ellipsis");
  items.push(total);
  return items;
}

/** Thanh phân trang dùng chung cho chuyên mục, tag, tác giả (ẩn khi chỉ 1 trang). */
export function Pagination({
  page,
  totalPages,
  basePath,
  label = "Phân trang",
  className,
}: PaginationProps) {
  const total = Math.max(1, Math.trunc(totalPages));
  const current = Math.min(Math.max(1, Math.trunc(page)), total);
  if (total <= 1) return null;

  const hasPrevious = current > 1;
  const hasNext = current < total;
  const items = buildPaginationItems(current, total);

  return (
    <nav
      aria-label={label}
      className={cn("flex flex-wrap items-center justify-center gap-2", className)}
    >
      {hasPrevious ? (
        <NextLink
          href={buildPageHref(basePath, current - 1)}
          rel="prev"
          aria-label="Trang trước"
          className={LINK_CLASS}
        >
          <IconChevronRight size={18} aria-hidden="true" className="rotate-180" />
          <span className="sr-only sm:not-sr-only sm:ml-1">Trang trước</span>
        </NextLink>
      ) : (
        <span aria-disabled="true" aria-label="Trang trước" className={DISABLED_CLASS}>
          <IconChevronRight size={18} aria-hidden="true" className="rotate-180" />
          <span className="sr-only sm:not-sr-only sm:ml-1">Trang trước</span>
        </span>
      )}

      <ol className="flex flex-wrap items-center gap-2">
        {items.map((item, index) =>
          item === "ellipsis" ? (
            <li
              key={`ellipsis-${index}`}
              aria-hidden="true"
              className="px-1 font-sans text-ui text-muted"
            >
              …
            </li>
          ) : (
            <li key={item}>
              {item === current ? (
                <span aria-current="page" className={CURRENT_CLASS}>
                  {item}
                </span>
              ) : (
                <NextLink
                  href={buildPageHref(basePath, item)}
                  aria-label={`Trang ${item}`}
                  className={LINK_CLASS}
                >
                  {item}
                </NextLink>
              )}
            </li>
          ),
        )}
      </ol>

      {hasNext ? (
        <NextLink
          href={buildPageHref(basePath, current + 1)}
          rel="next"
          aria-label="Trang sau"
          className={LINK_CLASS}
        >
          <span className="sr-only sm:not-sr-only sm:mr-1">Trang sau</span>
          <IconChevronRight size={18} aria-hidden="true" />
        </NextLink>
      ) : (
        <span aria-disabled="true" className={DISABLED_CLASS}>
          <span className="sr-only sm:not-sr-only sm:mr-1">Trang sau</span>
          <IconChevronRight size={18} aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
