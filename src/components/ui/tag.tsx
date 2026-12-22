import type { HTMLAttributes, MouseEvent } from "react";
import { cn } from "./cn";
import { IconClose } from "./icons";

export type TagTone = "matcha" | "hojicha" | "persimmon" | "kinako";

const DOT_CLASS: Readonly<Record<TagTone, string>> = {
  matcha: "bg-[var(--matcha-500)]",
  hojicha: "bg-[var(--hojicha-300)]",
  persimmon: "bg-[var(--persimmon-600)]",
  kinako: "bg-[var(--kinako-200)]",
};

export interface TagProps extends HTMLAttributes<HTMLSpanElement> {
  /** Màu chấm phân loại (tuỳ chọn). */
  tone?: TagTone;
  /** Trạng thái đang chọn cho thẻ lọc. */
  active?: boolean;
  /** Có handler thì hiện nút × để xoá thẻ. */
  onRemove?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Nhãn đọc được cho nút xoá; mặc định "Xoá thẻ <nội dung>". */
  removeLabel?: string;
}

/**
 * Thẻ giấy nhỏ hình vé — radius 4px, không pill. Có thể là thẻ chủ đề (chấm màu),
 * thẻ lọc (active) hoặc thẻ xoá được.
 */
export function Tag({
  tone,
  active = false,
  onRemove,
  removeLabel,
  className,
  children,
  ...props
}: TagProps) {
  const text = typeof children === "string" ? children : "";
  return (
    <span
      data-active={active || undefined}
      className={cn(
        "inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-1 font-sans text-caption leading-none font-medium",
        active ? "border-matcha bg-matcha text-on-matcha" : "border-line bg-sheet text-ink",
        className,
      )}
      {...props}
    >
      {tone ? (
        <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", DOT_CLASS[tone])} />
      ) : null}
      <span className="min-w-0 truncate">{children}</span>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel ?? (text ? `Xoá thẻ ${text}` : "Xoá thẻ")}
          className="-mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-[var(--radius-xs)] transition-colors duration-[var(--duration-fast)] hover:bg-matcha-soft"
        >
          <IconClose size={14} />
        </button>
      ) : null}
    </span>
  );
}
