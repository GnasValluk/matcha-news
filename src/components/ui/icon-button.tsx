import type { ComponentPropsWithRef } from "react";
import { cn } from "./cn";
import { Spinner } from "./spinner";

export type IconButtonVariant = "ghost" | "outline";
export type IconButtonSize = "md" | "lg";

export interface IconButtonProps extends Omit<ComponentPropsWithRef<"button">, "aria-label"> {
  /** Bắt buộc vì nút chỉ có icon — nhãn tiếng Việt đầy đủ. */
  "aria-label": string;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  loading?: boolean;
}

/**
 * Nút icon vuông, tối thiểu 44×44px. Icon truyền qua children (SVG 24px, nét 1.5px).
 */
export function IconButton({
  variant = "ghost",
  size = "md",
  loading = false,
  type = "button",
  disabled,
  className,
  children,
  "aria-label": ariaLabel,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={ariaLabel}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      data-variant={variant}
      data-size={size}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[var(--radius-sm)] transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] disabled:pointer-events-none disabled:opacity-50",
        size === "lg" ? "size-12" : "size-11",
        variant === "outline"
          ? "border border-line bg-sheet text-ink hover:border-ink hover:bg-sunk active:shadow-[var(--shadow-press)]"
          : "bg-transparent text-ink hover:bg-matcha-soft active:bg-sunk",
        className,
      )}
      {...props}
    >
      {loading ? <Spinner size={20} /> : children}
    </button>
  );
}
