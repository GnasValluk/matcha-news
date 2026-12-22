"use client";

import { DropdownMenu as DropdownPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "./cn";

export const Dropdown = DropdownPrimitive.Root;
export const DropdownTrigger = DropdownPrimitive.Trigger;
export const DropdownGroup = DropdownPrimitive.Group;
export const DropdownRadioGroup = DropdownPrimitive.RadioGroup;

export function DropdownContent({
  className,
  sideOffset = 6,
  ...props
}: ComponentProps<typeof DropdownPrimitive.Content>) {
  return (
    <DropdownPrimitive.Portal>
      <DropdownPrimitive.Content
        sideOffset={sideOffset}
        className={cn(
          "ui-dropdown-content z-[var(--z-dialog)] min-w-[11rem] rounded-[var(--radius-sm)] border border-line bg-sheet p-1.5 shadow-[var(--shadow-lift)] focus:outline-none",
          className,
        )}
        {...props}
      />
    </DropdownPrimitive.Portal>
  );
}

export function DropdownItem({
  className,
  tone = "default",
  ...props
}: ComponentProps<typeof DropdownPrimitive.Item> & { tone?: "default" | "danger" }) {
  return (
    <DropdownPrimitive.Item
      data-tone={tone}
      className={cn(
        "relative flex min-h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-xs)] px-3 py-2 font-sans text-ui transition-colors duration-[var(--duration-fast)] outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        tone === "danger"
          ? "text-[var(--color-danger)] data-[highlighted]:bg-sunk"
          : "text-ink data-[highlighted]:bg-matcha-soft",
        className,
      )}
      {...props}
    />
  );
}

export function DropdownLabel({
  className,
  ...props
}: ComponentProps<typeof DropdownPrimitive.Label>) {
  return (
    <DropdownPrimitive.Label
      className={cn("px-3 py-1.5 font-sans text-label text-muted uppercase", className)}
      {...props}
    />
  );
}

export function DropdownSeparator({
  className,
  ...props
}: ComponentProps<typeof DropdownPrimitive.Separator>) {
  return (
    <DropdownPrimitive.Separator className={cn("my-1.5 h-px bg-line", className)} {...props} />
  );
}
