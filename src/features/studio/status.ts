/**
 * Nhãn trạng thái bài viết + guard dữ liệu thô từ DB/JSON (P3-02).
 * Thuần TypeScript, khớp union `PostStatus` trong `src/features/auth/permissions.ts`
 * và enum `post_status` trong `src/db/schema.ts`.
 */
import type { PostStatus } from "@/features/auth/permissions";
import type { StudioPostVisibility } from "./types";

export const POST_STATUS_VALUES = [
  "draft",
  "in_review",
  "changes_requested",
  "scheduled",
  "published",
  "archived",
] as const satisfies readonly PostStatus[];

export type PostStatusValue = (typeof POST_STATUS_VALUES)[number];

export const POST_STATUS_LABELS: Readonly<Record<PostStatus, string>> = {
  draft: "Bản nháp",
  in_review: "Chờ duyệt",
  changes_requested: "Cần chỉnh sửa",
  scheduled: "Đã lên lịch",
  published: "Đã xuất bản",
  archived: "Lưu trữ",
};

export const POST_VISIBILITY_VALUES = [
  "public",
  "unlisted",
  "private",
] as const satisfies readonly StudioPostVisibility[];

export function isPostStatus(value: unknown): value is PostStatus {
  return typeof value === "string" && (POST_STATUS_VALUES as readonly string[]).includes(value);
}

export function isPostVisibility(value: unknown): value is StudioPostVisibility {
  return typeof value === "string" && (POST_VISIBILITY_VALUES as readonly string[]).includes(value);
}
