import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";

export type SidenoteTape = "matcha" | "hojicha" | "kinako";

export interface SidenoteProps {
  children: ReactNode;
  label?: string;
  tape?: SidenoteTape;
  className?: string;
}

/**
 * Ghi chú bên lề dạng giấy note + washi tape: desktop float lệch phải (CSS),
 * mobile nằm inline trong dòng đọc. Không dùng cho dữ liệu bắt buộc phải đọc trước.
 */
export function Sidenote({
  children,
  label = "Ghi chú bên lề",
  tape = "kinako",
  className,
}: SidenoteProps) {
  return (
    <aside className={cn("article-sidenote", className)} aria-label={label}>
      <span
        aria-hidden="true"
        className={cn(
          "washi-tape washi-tape--short washi-tape--slim washi-tape--tilt-left article-sidenote__tape",
          `washi-tape--${tape}`,
        )}
      />
      <p className="article-sidenote__label">{label}</p>
      <div className="article-sidenote__body">{children}</div>
    </aside>
  );
}
