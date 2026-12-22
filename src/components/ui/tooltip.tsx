"use client";

import { Tooltip as TooltipPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "./cn";

export type TooltipProviderProps = ComponentProps<typeof TooltipPrimitive.Provider>;

/** Bọc nhóm tooltip; mặc định trễ 400ms, bỏ trễ khi rê sang tooltip kế tiếp. */
export function TooltipProvider({
  delayDuration = 400,
  skipDelayDuration = 150,
  ...props
}: TooltipProviderProps) {
  return (
    <TooltipPrimitive.Provider
      delayDuration={delayDuration}
      skipDelayDuration={skipDelayDuration}
      {...props}
    />
  );
}

export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export function TooltipContent({
  className,
  sideOffset = 6,
  children,
  ...props
}: ComponentProps<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        sideOffset={sideOffset}
        className={cn(
          "ui-tooltip-content z-[var(--z-tooltip)] max-w-xs rounded-[var(--radius-sm)] bg-[var(--color-inverse-surface)] px-2.5 py-1.5 font-sans text-caption text-[var(--color-on-inverse)] shadow-[var(--shadow-paper)]",
          className,
        )}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow className="fill-[var(--color-inverse-surface)]" />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}
