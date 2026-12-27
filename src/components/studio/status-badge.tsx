import { cn } from "@/components/ui/cn";
import type { PostStatus } from "@/features/auth/permissions";
import { POST_STATUS_LABELS } from "@/features/studio/status";

export type StatusBadgeTone = "neutral" | "pending" | "positive" | "attention" | "muted";

/** Màu đi kèm nhãn chữ — không bao giờ chỉ dùng màu để phân biệt trạng thái. */
export const STATUS_BADGE_TONE: Readonly<Record<PostStatus, StatusBadgeTone>> = {
  draft: "neutral",
  in_review: "pending",
  changes_requested: "attention",
  scheduled: "pending",
  published: "positive",
  archived: "muted",
};

export interface StatusBadgeProps {
  status: PostStatus;
  className?: string;
}

/** Huy hiệu trạng thái bài viết: nhãn tiếng Việt + tông màu token (xem `studio.css`). */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <span
      className={cn("studio-status-badge", className)}
      data-tone={STATUS_BADGE_TONE[status]}
      data-status={status}
    >
      {POST_STATUS_LABELS[status]}
    </span>
  );
}
