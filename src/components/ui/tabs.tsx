"use client";

import { Tabs as TabsPrimitive } from "radix-ui";
import { createContext, useContext, type ComponentProps } from "react";
import { cn } from "./cn";

export type TabsVariant = "underline" | "segmented";

const TabsVariantContext = createContext<TabsVariant>("underline");

export interface TabsProps extends ComponentProps<typeof TabsPrimitive.Root> {
  variant?: TabsVariant;
}

/** Tab (Radix Tabs): underline nét mực hoặc segmented nền giấy chìm. */
export function Tabs({ variant = "underline", className, ...props }: TabsProps) {
  return (
    <TabsVariantContext.Provider value={variant}>
      <TabsPrimitive.Root className={cn("w-full", className)} {...props} />
    </TabsVariantContext.Provider>
  );
}

export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  const variant = useContext(TabsVariantContext);
  return (
    <TabsPrimitive.List
      data-variant={variant}
      className={cn(
        variant === "underline"
          ? "flex items-center gap-1 overflow-x-auto border-b border-line"
          : "inline-flex w-fit items-center gap-1 rounded-[var(--radius-sm)] border border-line bg-sunk p-1",
        className,
      )}
      {...props}
    />
  );
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  const variant = useContext(TabsVariantContext);
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 font-sans text-ui font-medium transition-colors duration-[var(--duration-fast)] disabled:pointer-events-none disabled:opacity-50",
        variant === "underline"
          ? "ui-tabs-trigger--underline relative min-h-11 px-3 text-muted hover:text-ink data-[state=active]:text-ink"
          : "min-h-10 rounded-[var(--radius-xs)] px-3 text-muted hover:text-ink data-[state=active]:bg-sheet data-[state=active]:text-ink data-[state=active]:shadow-[var(--shadow-paper)]",
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      className={cn("mt-4 font-sans text-ui text-ink focus:outline-none", className)}
      {...props}
    />
  );
}
