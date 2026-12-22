import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "./cn";
import { Spinner } from "./spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export const BUTTON_VARIANT_CLASS: Readonly<Record<ButtonVariant, string>> = {
  primary:
    "bg-matcha text-on-matcha shadow-[var(--shadow-print)] hover:bg-matcha-hover hover:-translate-y-px active:translate-y-0 active:shadow-[var(--shadow-press)]",
  secondary:
    "border-[1.5px] border-ink bg-sheet text-ink hover:bg-sunk active:shadow-[var(--shadow-press)]",
  ghost: "bg-transparent text-ink hover:bg-matcha-soft active:bg-sunk",
  danger:
    "bg-[var(--color-danger)] text-on-matcha shadow-[var(--shadow-print)] hover:brightness-95 hover:-translate-y-px active:translate-y-0 active:shadow-[var(--shadow-press)]",
};

export const BUTTON_SIZE_CLASS: Readonly<Record<ButtonSize, string>> = {
  sm: "min-h-10 px-3.5 text-caption",
  md: "min-h-11 px-5 text-ui",
  lg: "min-h-12 px-6 text-ui",
};

export interface ButtonProps extends ComponentPropsWithRef<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Nhãn đọc được thêm khi đang tải (mặc định chỉ giữ nhãn nút). */
  loadingLabel?: string;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

/**
 * Nút thao tác chính. Mặc định `type="button"` để không vô tình submit form;
 * truyền `type="submit"` khi cần.
 */
export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  loadingLabel,
  leadingIcon,
  trailingIcon,
  type = "button",
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <button
      type={type}
      data-variant={variant}
      data-size={size}
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      disabled={isDisabled}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-[var(--radius-sm)] font-sans font-semibold transition-[background-color,color,border-color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)] disabled:pointer-events-none disabled:opacity-50 aria-busy:pointer-events-none",
        BUTTON_VARIANT_CLASS[variant],
        BUTTON_SIZE_CLASS[size],
        className,
      )}
      {...props}
    >
      {loading ? (
        <Spinner size={size === "lg" ? 20 : 18} />
      ) : leadingIcon ? (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {leadingIcon}
        </span>
      ) : null}
      {children}
      {loading && loadingLabel ? <span className="sr-only"> {loadingLabel}</span> : null}
      {!loading && trailingIcon ? (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {trailingIcon}
        </span>
      ) : null}
    </button>
  );
}
