import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export type SkeletonVariant = "text" | "card" | "image";

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  variant?: SkeletonVariant;
}

const SKELETON_VARIANT_CLASS: Readonly<Record<SkeletonVariant, string>> = {
  text: "h-4 w-full rounded-[var(--radius-xs)]",
  card: "h-36 w-full rounded-[var(--radius-md)]",
  image: "aspect-[16/10] w-full rounded-[var(--radius-sm)]",
};

/** Khung giấy chờ nội dung: nền --color-surface-muted + vệt sáng rất nhẹ. */
export function Skeleton({ variant = "text", className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      data-variant={variant}
      className={cn("ui-skeleton block", SKELETON_VARIANT_CLASS[variant], className)}
      {...props}
    />
  );
}
