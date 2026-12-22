import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export type StampShape = "circle" | "rect";
export type StampTilt = "left" | "straight" | "right";

export interface StampProps extends HTMLAttributes<HTMLSpanElement> {
  shape?: StampShape;
  tilt?: StampTilt;
  /** Chỉ trang trí: ẩn khỏi cây trợ năng (aria-hidden). */
  decorative?: boolean;
}

/**
 * Con dấu mực in (P1-03 `.stamp-ink`). Nếu mang nghĩa ("Mới", "Matcha chọn")
 * thì để chữ đọc được; nếu chỉ trang trí thì truyền `decorative`.
 */
export function Stamp({
  shape = "circle",
  tilt = "left",
  decorative = false,
  className,
  children,
  ...props
}: StampProps) {
  return (
    <span
      aria-hidden={decorative ? true : undefined}
      className={cn(
        "stamp-ink",
        shape === "rect" && "stamp-ink--rect",
        tilt === "straight" && "stamp-ink--straight",
        tilt === "right" && "stamp-ink--tilt-right",
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
