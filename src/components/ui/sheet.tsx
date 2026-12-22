"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";
import { IconClose } from "./icons";

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;
export const SheetPortal = DialogPrimitive.Portal;

export type SheetSide = "right" | "left" | "bottom";

const SHEET_SIDE_CLASS: Readonly<Record<SheetSide, string>> = {
  right: "inset-y-0 right-0 h-full w-[min(92vw,26rem)] border-l",
  left: "inset-y-0 left-0 h-full w-[min(92vw,26rem)] border-r",
  bottom: "inset-x-0 bottom-0 max-h-[85dvh] w-full border-t",
};

export interface SheetContentProps extends Omit<
  ComponentProps<typeof DialogPrimitive.Content>,
  "title"
> {
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  side?: SheetSide;
  closeLabel?: string;
  showClose?: boolean;
}

/**
 * Bảng trượt (Radix Dialog): `bottom` cho mobile, `right`/`left` cho studio.
 * Dùng chung cơ chế bẫy focus/đóng Esc/trả focus với Dialog.
 */
export function SheetContent({
  title,
  description,
  footer,
  side = "right",
  closeLabel = "Đóng bảng",
  showClose = true,
  className,
  children,
  ...props
}: SheetContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="ui-overlay fixed inset-0 z-[var(--z-overlay)]" />
      <DialogPrimitive.Content
        data-side={side}
        className={cn(
          "ui-sheet-content fixed z-[var(--z-dialog)] flex flex-col overflow-hidden border-line bg-sheet shadow-[var(--shadow-lift)] focus:outline-none",
          SHEET_SIDE_CLASS[side],
          side === "bottom" && "rounded-t-[var(--radius-lg)]",
          side === "right" && "rounded-l-[var(--radius-md)]",
          side === "left" && "rounded-r-[var(--radius-md)]",
          className,
        )}
        {...props}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line p-6 pb-4">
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
        <div className="min-h-0 flex-1 overflow-y-auto p-6 font-sans text-ui text-ink">
          {children}
        </div>
        {footer ? (
          <div className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-line p-6">
            {footer}
          </div>
        ) : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
