import { cn } from "./cn";

export interface SpinnerProps {
  size?: number;
  className?: string;
  /** Nếu truyền, spinner mang nghĩa trạng thái và có nhãn đọc được. */
  label?: string;
}

/** Vòng xoắn nét mảnh kiểu khuấy trà — dùng cho trạng thái đang tải. */
export function Spinner({ size = 18, className, label }: SpinnerProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      className={cn("shrink-0 animate-spin motion-reduce:animate-none", className)}
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {label ? <title>{label}</title> : null}
      <path d="M12 3a9 9 0 1 0 9 9" />
      <path d="M12 7a5 5 0 1 0 5 5" opacity="0.55" />
    </svg>
  );
}
