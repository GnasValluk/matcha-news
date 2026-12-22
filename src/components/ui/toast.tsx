"use client";

import { Toast as ToastPrimitive } from "radix-ui";
import { useCallback, useRef, useState, type ComponentProps } from "react";
import { cn } from "./cn";
import { IconClose } from "./icons";

export type ToastTone = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  description?: string;
  /** Mặc định 5000ms theo docs/02-DESIGN-SYSTEM.md §7.1. */
  duration?: number;
}

const TOAST_DOT_CLASS: Readonly<Record<ToastTone, string>> = {
  success: "bg-[var(--color-success)]",
  error: "bg-[var(--color-danger)]",
  info: "bg-[var(--color-secondary)]",
};

export type ToastProviderProps = ComponentProps<typeof ToastPrimitive.Provider>;

/**
 * Bọc phần cây có toast; tự gắn viewport ở góc dưới phải. Radix tự tạm dừng
 * đồng hồ khi hover/focus, đóng bằng Esc và hỗ trợ vuốt để tắt.
 */
export function ToastProvider({
  duration = 5000,
  swipeDirection = "right",
  label = "Thông báo",
  children,
  ...props
}: ToastProviderProps) {
  return (
    <ToastPrimitive.Provider
      duration={duration}
      swipeDirection={swipeDirection}
      label={label}
      {...props}
    >
      {children}
      <ToastPrimitive.Viewport
        aria-label={label}
        className="fixed right-4 bottom-4 z-[var(--z-toast)] m-0 flex w-[min(92vw,24rem)] list-none flex-col gap-3 p-0 outline-none"
      />
    </ToastPrimitive.Provider>
  );
}

export interface ToastProps {
  item: ToastItem;
  onDismiss: (id: string) => void;
  className?: string;
}

/** Một thông báo đang mở (controlled bởi hàng đợi). */
export function Toast({ item, onDismiss, className }: ToastProps) {
  return (
    <ToastPrimitive.Root
      open
      type={item.tone === "error" ? "foreground" : "background"}
      role={item.tone === "error" ? "alert" : "status"}
      duration={item.duration ?? 5000}
      onOpenChange={(open) => {
        if (!open) onDismiss(item.id);
      }}
      className={cn(
        "ui-toast-root relative flex items-start gap-3 rounded-[var(--radius-md)] border border-line bg-sheet p-4 pr-2 shadow-[var(--shadow-lift)]",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", TOAST_DOT_CLASS[item.tone])}
      />
      <div className="min-w-0 flex-1">
        <ToastPrimitive.Title className="font-sans text-ui font-semibold text-ink">
          {item.title}
        </ToastPrimitive.Title>
        {item.description ? (
          <ToastPrimitive.Description className="mt-1 font-sans text-caption text-muted">
            {item.description}
          </ToastPrimitive.Description>
        ) : null}
      </div>
      <ToastPrimitive.Close
        aria-label="Đóng thông báo"
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-muted transition-colors duration-[var(--duration-fast)] hover:bg-matcha-soft hover:text-ink"
      >
        <IconClose size={18} />
      </ToastPrimitive.Close>
    </ToastPrimitive.Root>
  );
}

export interface ToasterProps {
  toasts: readonly ToastItem[];
  onDismiss: (id: string) => void;
}

export function Toaster({ toasts, onDismiss }: ToasterProps) {
  return (
    <>
      {toasts.map((item) => (
        <Toast key={item.id} item={item} onDismiss={onDismiss} />
      ))}
    </>
  );
}

export interface ToastQueue {
  toasts: ToastItem[];
  push: (toast: Omit<ToastItem, "id">) => void;
  dismiss: (id: string) => void;
}

/** Hàng đợi toast tối giản cho client component. */
export function useToastQueue(): ToastQueue {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const push = useCallback((toast: Omit<ToastItem, "id">) => {
    counter.current += 1;
    const id = `toast-${counter.current}`;
    setToasts((current) => [...current, { ...toast, id }]);
  }, []);

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  return { toasts, push, dismiss };
}
