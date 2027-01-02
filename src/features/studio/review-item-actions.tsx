"use client";

/**
 * Cụm thao tác workflow trên một thẻ hàng đợi duyệt (P3-07) — client leaf nhỏ.
 * Gọi Server Action chung `runStudioWorkflowAction`; thành công thì điều hướng
 * lại hàng đợi kèm `?cap-nhat=<action>` để trang hiện thông báo (thẻ vừa đổi
 * trạng thái sẽ rời tab hiện tại).
 */
import { useRouter } from "next/navigation";
import { StudioWorkflowActions } from "./workflow-action-controls";
import { buildStudioReviewQueueHref } from "./workflow-model";
import type { StudioReviewQueueFilters, StudioWorkflowActionOption } from "./types";

export interface StudioReviewItemActionsProps {
  postId: string;
  options: readonly StudioWorkflowActionOption[];
  scheduledForLocal: string;
  filters: StudioReviewQueueFilters;
  page: number;
}

export function StudioReviewItemActions({
  postId,
  options,
  scheduledForLocal,
  filters,
  page,
}: StudioReviewItemActionsProps) {
  const router = useRouter();

  return (
    <StudioWorkflowActions
      postId={postId}
      options={options}
      defaultScheduledForLocal={scheduledForLocal}
      compact
      onSuccess={(result) => {
        if (result.redirectTo) {
          window.location.assign(result.redirectTo);
          return;
        }
        router.replace(buildStudioReviewQueueHref(filters, page, result.action));
      }}
    />
  );
}
