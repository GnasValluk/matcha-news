/**
 * Mô hình thuần cho workflow duyệt bài + revision + phản hồi biên tập (P3-07).
 *
 * - Ma trận chuyển trạng thái theo docs/03-ARCHITECTURE.md §8.1:
 *   contributor chỉ `draft/changes_requested → in_review`; author tự publish/
 *   schedule bài của mình; editor/admin chuyển được mọi bước; `published → draft`
 *   (gỡ xuất bản) chỉ editor/admin.
 * - Cùng một hàm `buildWorkflowActionOptions` dùng cho editor, hàng đợi duyệt
 *   và test — nút bị khoá luôn kèm lý do tiếng Việt, server vẫn kiểm lại.
 * - Không import DB/Drizzle/session/DOM/next để dùng được ở server, client và test.
 */
import { can, type AuthActor, type PostStatus } from "@/features/auth/permissions";
import { roleAtLeast } from "@/features/auth/roles";
import {
  formatDateTime,
  formatSiteDateTimeLocal,
  parseSiteDateTimeLocal,
  toSiteIsoString,
} from "@/lib/date";
import { parsePositiveInt } from "@/lib/pagination";
import { POST_STATUS_LABELS } from "./status";
import {
  STUDIO_POSTS_PATH,
  STUDIO_POSTS_WORKFLOW_NOTICE_PARAM,
  STUDIO_REVIEW_MAX_QUERY,
  STUDIO_REVIEW_NOTICE_PARAM,
  STUDIO_REVIEW_PATH,
  STUDIO_REVIEW_QUEUE_STATUSES,
  STUDIO_SEO_SCHEDULE_MAX_DAYS,
  STUDIO_WORKFLOW_ACTIONS,
  type StudioReviewQueueFilters,
  type StudioReviewQueueParams,
  type StudioReviewQueueStatus,
  type StudioWorkflowAction,
  type StudioWorkflowActionOption,
  type StudioWorkflowActionTone,
  type StudioWorkflowTransitionAction,
} from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_REVIEW_PAGE = 9999;

/** Thứ tự hiển thị nút hành động trong panel workflow và hàng đợi duyệt. */
export const STUDIO_WORKFLOW_TRANSITION_ACTIONS: readonly StudioWorkflowTransitionAction[] = [
  "submit_review",
  "publish",
  "schedule",
  "request_changes",
  "unpublish",
  "archive",
];

/** Ghi chú tự động của snapshot — dùng để phân biệt revision tự động với bản lưu tay. */
export const STUDIO_AUTO_REVISION_NOTES = {
  submit_review: "Gửi duyệt",
  request_changes: "Yêu cầu chỉnh sửa",
  publish: "Xuất bản",
  archive: "Lưu trữ",
  restore_before: "Tự động lưu trước khi khôi phục",
  restore_after: "Khôi phục phiên bản cũ",
} as const;

export const STUDIO_MANUAL_REVISION_DEFAULT_NOTE = "Lưu phiên bản";

const AUTO_REVISION_NOTE_SET: ReadonlySet<string> = new Set(
  Object.values(STUDIO_AUTO_REVISION_NOTES),
);

export function isAutoRevisionNote(note: string | null | undefined): boolean {
  return typeof note === "string" && AUTO_REVISION_NOTE_SET.has(note.trim());
}

/** Các hành động tự động tạo snapshot trước khi đổi trạng thái. */
export const STUDIO_SNAPSHOT_TRANSITION_ACTIONS: ReadonlySet<StudioWorkflowTransitionAction> =
  new Set(["submit_review", "request_changes", "publish", "archive"]);

const TRANSITIONS: Readonly<
  Record<PostStatus, Partial<Record<StudioWorkflowTransitionAction, PostStatus>>>
> = {
  draft: {
    submit_review: "in_review",
    schedule: "scheduled",
    archive: "archived",
  },
  in_review: {
    request_changes: "changes_requested",
    schedule: "scheduled",
    publish: "published",
    archive: "archived",
  },
  changes_requested: {
    submit_review: "in_review",
    archive: "archived",
  },
  scheduled: {
    publish: "published",
    archive: "archived",
  },
  published: {
    unpublish: "draft",
    archive: "archived",
  },
  archived: {},
};

/** Trạng thái đích hợp lệ của `action` từ `current`, hoặc `null` nếu không hợp lệ. */
export function resolveWorkflowTransition(
  current: PostStatus,
  action: StudioWorkflowTransitionAction,
): PostStatus | null {
  return TRANSITIONS[current]?.[action] ?? null;
}

export interface WorkflowPostPermissionTarget {
  authorId: string;
  status: PostStatus;
}

/** Kiểm tra quyền của một bước chuyển trạng thái (dùng chung server + UI). */
export function canPerformWorkflowTransition(
  actor: AuthActor,
  post: WorkflowPostPermissionTarget,
  action: StudioWorkflowTransitionAction,
): boolean {
  const resource = { ownerId: post.authorId, status: post.status };
  switch (action) {
    case "submit_review":
      return can(actor, "post:submit_review", resource);
    case "request_changes":
      return can(actor, "post:edit_any", resource);
    case "schedule":
      return can(actor, "post:publish", resource);
    case "publish":
      return can(actor, "post:publish", resource);
    case "archive":
      return can(actor, "post:edit_any", resource);
    case "unpublish":
      // Gỡ bài đã xuất bản khỏi public: chỉ editor/admin, không gồm author tự gỡ.
      return can(actor, "post:edit_any", resource);
    default: {
      const exhaustiveCheck: never = action;
      void exhaustiveCheck;
      return false;
    }
  }
}

export function canSaveWorkflowRevision(
  actor: AuthActor,
  post: WorkflowPostPermissionTarget,
): boolean {
  return can(actor, "post:edit", { ownerId: post.authorId, status: post.status });
}

export function canRestoreWorkflowRevision(
  actor: AuthActor,
  post: WorkflowPostPermissionTarget,
): boolean {
  return can(actor, "post:edit", { ownerId: post.authorId, status: post.status });
}

function deniedReasonForAction(
  actor: AuthActor,
  post: WorkflowPostPermissionTarget,
  action: StudioWorkflowTransitionAction,
): string {
  if (roleAtLeast(actor.role, "editor")) {
    return "Bạn không có quyền thực hiện thao tác này trên bài viết ở trạng thái hiện tại.";
  }
  switch (action) {
    case "request_changes":
    case "archive":
    case "unpublish":
      return "Chỉ biên tập viên trở lên mới thực hiện được thao tác này.";
    case "publish":
    case "schedule":
      if (actor.role === "author") {
        return "Bạn chỉ có thể xuất bản hoặc lên lịch bài viết của chính mình.";
      }
      return "Vai trò của bạn không có quyền xuất bản hoặc lên lịch bài viết.";
    case "submit_review":
      if (post.authorId !== actor.id) {
        return "Bạn chỉ có thể gửi duyệt bài viết của chính mình.";
      }
      return "Chỉ bài ở trạng thái Bản nháp hoặc Cần chỉnh sửa mới gửi duyệt được.";
    default:
      return "Bạn không có quyền thực hiện thao tác này.";
  }
}

interface WorkflowActionMeta {
  label: string;
  description: string;
  tone: StudioWorkflowActionTone;
  requiresNote: boolean;
  requiresSchedule: boolean;
  confirm: boolean;
}

const ACTION_META: Readonly<Record<StudioWorkflowTransitionAction, WorkflowActionMeta>> = {
  submit_review: {
    label: "Gửi duyệt",
    description: "Chuyển bài cho biên tập viên xem xét và tự lưu một phiên bản.",
    tone: "primary",
    requiresNote: false,
    requiresSchedule: false,
    confirm: false,
  },
  publish: {
    label: "Xuất bản",
    description: "Đưa bài lên trang công khai ngay; cần đạt đủ các mục bắt buộc.",
    tone: "primary",
    requiresNote: false,
    requiresSchedule: false,
    confirm: true,
  },
  schedule: {
    label: "Lên lịch xuất bản",
    description: "Hẹn giờ đăng bài trong tương lai; cần quyền xuất bản và đạt đủ mục bắt buộc.",
    tone: "secondary",
    requiresNote: false,
    requiresSchedule: true,
    confirm: false,
  },
  request_changes: {
    label: "Yêu cầu chỉnh sửa",
    description: "Trả bài cho tác giả kèm phản hồi biên tập bắt buộc.",
    tone: "secondary",
    requiresNote: true,
    requiresSchedule: false,
    confirm: false,
  },
  unpublish: {
    label: "Gỡ xuất bản",
    description: "Đưa bài đã xuất bản về Bản nháp và gỡ khỏi trang công khai ngay.",
    tone: "danger",
    requiresNote: false,
    requiresSchedule: false,
    confirm: true,
  },
  archive: {
    label: "Lưu trữ",
    description: "Ẩn bài khỏi quy trình và trang công khai; lịch sử phiên bản vẫn được giữ.",
    tone: "danger",
    requiresNote: false,
    requiresSchedule: false,
    confirm: true,
  },
};

export interface WorkflowActionOptionsInput {
  actor: AuthActor;
  post: WorkflowPostPermissionTarget;
  publishReady: boolean;
  blockingCount?: number;
}

/** Danh sách 6 thao tác chuyển trạng thái kèm trạng thái khoá + lý do tiếng Việt. */
export function buildWorkflowActionOptions(
  input: WorkflowActionOptionsInput,
): StudioWorkflowActionOption[] {
  const { actor, post, publishReady } = input;
  const blockingCount = Math.max(0, input.blockingCount ?? 0);

  return STUDIO_WORKFLOW_TRANSITION_ACTIONS.map((action) => {
    const meta = ACTION_META[action];
    const target = resolveWorkflowTransition(post.status, action);
    let disabledReason = "";

    if (target === null) {
      disabledReason = `Không áp dụng cho trạng thái “${POST_STATUS_LABELS[post.status]}”.`;
    } else if (!canPerformWorkflowTransition(actor, post, action)) {
      disabledReason = deniedReasonForAction(actor, post, action);
    } else if (!publishReady && (action === "publish" || action === "schedule")) {
      disabledReason =
        blockingCount > 0
          ? `Còn ${blockingCount} mục bắt buộc chưa đạt trước khi ${
              action === "publish" ? "xuất bản" : "lên lịch xuất bản"
            }.`
          : `Chưa đạt đủ điều kiện bắt buộc để ${
              action === "publish" ? "xuất bản" : "lên lịch xuất bản"
            }.`;
    }

    return {
      action,
      label: meta.label,
      description: meta.description,
      tone: meta.tone,
      requiresNote: meta.requiresNote,
      requiresSchedule: meta.requiresSchedule,
      confirm: meta.confirm,
      disabled: disabledReason.length > 0,
      disabledReason,
    };
  });
}

/** Danh sách action có thể thao tác ngay (không bị khoá). */
export function getEnabledWorkflowAction(
  options: readonly StudioWorkflowActionOption[],
  action: StudioWorkflowTransitionAction,
): StudioWorkflowActionOption | null {
  const option = options.find((item) => item.action === action);
  return option && !option.disabled ? option : null;
}

export type WorkflowScheduleValidation =
  | { ok: true; date: Date; scheduledForLocal: string }
  | { ok: false; message: string };

/** Validate thời gian lên lịch (giờ Việt Nam): hợp lệ, tương lai, ≤ 730 ngày. */
export function validateWorkflowSchedule(
  scheduledForLocal: string,
  now: Date,
): WorkflowScheduleValidation {
  const trimmed = typeof scheduledForLocal === "string" ? scheduledForLocal.trim() : "";
  if (!trimmed) {
    return { ok: false, message: "Vui lòng chọn thời gian xuất bản." };
  }
  const date = parseSiteDateTimeLocal(trimmed);
  if (!date) {
    return {
      ok: false,
      message: "Lịch xuất bản phải theo dạng YYYY-MM-DDTHH:mm (giờ Việt Nam) và là thời điểm hợp lệ.",
    };
  }
  if (date.getTime() <= now.getTime()) {
    return { ok: false, message: "Thời gian lên lịch phải ở tương lai." };
  }
  if (date.getTime() > now.getTime() + STUDIO_SEO_SCHEDULE_MAX_DAYS * DAY_MS) {
    return {
      ok: false,
      message: `Chỉ có thể lên lịch trong vòng ${STUDIO_SEO_SCHEDULE_MAX_DAYS} ngày tới.`,
    };
  }
  return { ok: true, date, scheduledForLocal: formatSiteDateTimeLocal(date) };
}

/* -------------------------------------------------------------------------- */
/* Thông báo sau thao tác + đọc query param                                   */
/* -------------------------------------------------------------------------- */

export const STUDIO_WORKFLOW_NOTICES: Readonly<Record<StudioWorkflowAction, string>> = {
  submit_review: "Đã gửi duyệt. Biên tập viên sẽ xem bài và phản hồi.",
  publish: "Đã xuất bản bài viết lên trang công khai.",
  schedule: "Đã lên lịch xuất bản. Bài sẽ tự đăng khi đến giờ.",
  request_changes: "Đã gửi yêu cầu chỉnh sửa cho tác giả.",
  unpublish: "Đã gỡ xuất bản — bài quay về Bản nháp và không còn hiển thị công khai.",
  archive: "Đã chuyển bài vào Lưu trữ.",
  save_revision: "Đã lưu một phiên bản mới của bài.",
  restore_revision: "Đã khôi phục nội dung từ phiên bản cũ thành bản mới.",
};

const ACTION_SET: ReadonlySet<string> = new Set(STUDIO_WORKFLOW_ACTIONS);

export function getWorkflowNotice(action: StudioWorkflowAction): string {
  return STUDIO_WORKFLOW_NOTICES[action];
}

/** Đọc `?cap-nhat=<action>` sau khi chuyển trang; giá trị lạ trả `null`. */
export function parseStudioPostsWorkflowNotice(raw: unknown): StudioWorkflowAction | null {
  if (!raw || typeof raw !== "object") return null;
  const value = (raw as Record<string, unknown>)[STUDIO_POSTS_WORKFLOW_NOTICE_PARAM];
  const single = Array.isArray(value) ? value[0] : value;
  return typeof single === "string" && ACTION_SET.has(single)
    ? (single as StudioWorkflowAction)
    : null;
}

export function buildStudioPostsWorkflowNoticeHref(action: StudioWorkflowAction): string {
  return `${STUDIO_POSTS_PATH}?${STUDIO_POSTS_WORKFLOW_NOTICE_PARAM}=${action}`;
}

/* -------------------------------------------------------------------------- */
/* Hàng đợi duyệt `/studio/duyet-bai`                                         */
/* -------------------------------------------------------------------------- */

const REVIEW_STATUS_SET: ReadonlySet<string> = new Set(STUDIO_REVIEW_QUEUE_STATUSES);

export function isStudioReviewQueueStatus(value: unknown): value is StudioReviewQueueStatus {
  return typeof value === "string" && REVIEW_STATUS_SET.has(value);
}

function firstString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : "";
  return typeof value === "string" ? value : "";
}

/** Đọc URL state hàng đợi duyệt lenient: `status`, `q`, `page`. */
export function parseStudioReviewQueueParams(
  raw: Record<string, string | string[] | undefined> | null | undefined,
): StudioReviewQueueParams {
  const source = raw ?? {};
  const statusRaw = firstString(source.status).trim();
  const status: StudioReviewQueueStatus = isStudioReviewQueueStatus(statusRaw)
    ? statusRaw
    : "in_review";
  const q = firstString(source.q).replace(/\s+/g, " ").trim().slice(0, STUDIO_REVIEW_MAX_QUERY);
  const pageRaw = parsePositiveInt(firstString(source.page));
  const page = pageRaw === null ? 1 : Math.min(pageRaw, MAX_REVIEW_PAGE);
  return { status, q, page };
}

export function hasActiveStudioReviewFilters(filters: StudioReviewQueueFilters): boolean {
  return filters.status !== "in_review" || filters.q.length > 0;
}

export function buildStudioReviewQueueHref(
  filters: StudioReviewQueueFilters,
  page = 1,
  notice?: StudioWorkflowAction | null,
): string {
  const params = new URLSearchParams();
  if (filters.status !== "in_review") params.set("status", filters.status);
  if (filters.q) params.set("q", filters.q);
  if (Number.isInteger(page) && page > 1) params.set("page", String(page));
  if (notice && ACTION_SET.has(notice)) params.set(STUDIO_REVIEW_NOTICE_PARAM, notice);
  const query = params.toString();
  return query ? `${STUDIO_REVIEW_PATH}?${query}` : STUDIO_REVIEW_PATH;
}

/** Đọc `?cap-nhat=<action>` của hàng đợi duyệt; giá trị lạ trả `null`. */
export function parseStudioReviewNotice(raw: unknown): StudioWorkflowAction | null {
  if (!raw || typeof raw !== "object") return null;
  const value = (raw as Record<string, unknown>)[STUDIO_REVIEW_NOTICE_PARAM];
  const single = Array.isArray(value) ? value[0] : value;
  return typeof single === "string" && ACTION_SET.has(single)
    ? (single as StudioWorkflowAction)
    : null;
}

/* -------------------------------------------------------------------------- */
/* Định dạng ngày giờ cho revision/feedback (thuần, nhận Date)                */
/* -------------------------------------------------------------------------- */

export function formatWorkflowTimestamp(date: Date | null): string {
  return date ? formatDateTime(date) : "—";
}

export function workflowIsoTimestamp(date: Date | null): string {
  return date ? toSiteIsoString(date) : "";
}

export function workflowLocalSchedule(date: Date | null): string {
  return date ? formatSiteDateTimeLocal(date) : "";
}
