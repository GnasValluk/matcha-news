"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";
import { IconClose } from "./icons";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogPortal = DialogPrimitive.Portal;

export type DialogSize = "sm" | "md" | "lg";

const DIALOG_SIZE_CLASS: Readonly<Record<DialogSize, string>> = {
  sm: "max-w-md",
  md: "max-w-xl",
  lg: "max-w-3xl",
};

export interface DialogContentProps extends Omit<
  ComponentProps<typeof DialogPrimitive.Content>,
  "title"
> {
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  size?: DialogSize;
  closeLabel?: string;
  showClose?: boolean;
}

/**
 * Hộp thoại modal (Radix Dialog): bẫy focus, đóng bằng Esc/overlay, trả focus về
 * nút mở. Luôn có Title + Description để trình đọc màn hình đọc được ngữ cảnh.
 */
export function DialogContent({
  title,
  description,
  footer,
  size = "md",
  closeLabel = "Đóng hộp thoại",
  showClose = true,
  className,
  children,
  ...props
}: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="ui-overlay fixed inset-0 z-[var(--z-overlay)]" />
      <DialogPrimitive.Content
        className={cn(
          "ui-dialog-content fixed top-1/2 left-1/2 z-[var(--z-dialog)] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[var(--radius-md)] border border-line bg-sheet p-6 shadow-[var(--shadow-lift)] focus:outline-none",
          DIALOG_SIZE_CLASS[size],
          className,
        )}
        {...props}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <DialogPrimitive.Title className="font-heading text-h3 text-ink">
              {title}
            </DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description className="mt-2 font-sans text-ui text-muted">
                {description}
              </DialogPrimitive.Description>
            ) : null}
          </div>
          {showClose ? (
            <DialogPrimitive.Close
              aria-label={closeLabel}
              className="-mt-1.5 -mr-1.5 inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-ink transition-colors duration-[var(--duration-fast)] hover:bg-matcha-soft"
            >
              <IconClose />
            </DialogPrimitive.Close>
          ) : null}
        </div>
        {children ? <div className="mt-5 font-sans text-ui text-ink">{children}</div> : null}
        {footer ? <div className="mt-6 flex flex-wrap justify-end gap-3">{footer}</div> : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
