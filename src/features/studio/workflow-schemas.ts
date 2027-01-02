/**
 * Validate payload thao tác workflow từ Studio (P3-07) bằng Zod `.strict()`.
 *
 * - Chỉ nhận `postId`, `action`, `note?`, `scheduledForLocal?`, `revisionId?`.
 * - Từ chối mọi trường quyền/nội dung lạ (`status`, `authorId`, `editorId`,
 *   `publishedAt`, `contentJson`, `contentVersion`, `role`…) vì `.strict()`.
 * - Quy tắc theo hành động: `request_changes` bắt buộc có phản hồi;
 *   `schedule` bắt buộc có thời gian hợp lệ dạng `YYYY-MM-DDTHH:mm`;
 *   `restore_revision` bắt buộc có `revisionId`; lưu phiên bản tay giới hạn
 *   ghi chú ngắn hơn phản hồi biên tập.
 */
import { z } from "zod";
import { parseSiteDateTimeLocal } from "@/lib/date";
import {
  STUDIO_WORKFLOW_ACTIONS,
  STUDIO_WORKFLOW_NOTE_MAX,
  STUDIO_WORKFLOW_REVISION_NOTE_MAX,
  type StudioWorkflowField,
  type StudioWorkflowRequest,
} from "./types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const WORKFLOW_FIELDS: readonly StudioWorkflowField[] = [
  "postId",
  "action",
  "note",
  "scheduledForLocal",
  "revisionId",
];

const fieldSet: ReadonlySet<string> = new Set(WORKFLOW_FIELDS);

function isWorkflowField(value: unknown): value is StudioWorkflowField {
  return typeof value === "string" && fieldSet.has(value);
}

const workflowSchema = z
  .object({
    postId: z.string().trim().regex(UUID_PATTERN, "Mã bài viết không hợp lệ."),
    action: z.enum(STUDIO_WORKFLOW_ACTIONS),
    note: z
      .string()
      .trim()
      .max(STUDIO_WORKFLOW_NOTE_MAX, `Ghi chú tối đa ${STUDIO_WORKFLOW_NOTE_MAX} ký tự.`)
      .optional(),
    scheduledForLocal: z
      .string()
      .trim()
      .max(32, "Thời gian lên lịch không hợp lệ.")
      .optional(),
    revisionId: z
      .string()
      .trim()
      .regex(UUID_PATTERN, "Mã phiên bản không hợp lệ.")
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.action === "request_changes") {
      if (!data.note || data.note.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["note"],
          message: "Vui lòng nhập phản hồi biên tập để tác giả biết cần sửa gì.",
        });
      }
      return;
    }
    if (data.action === "save_revision" && data.note && data.note.length > STUDIO_WORKFLOW_REVISION_NOTE_MAX) {
      ctx.addIssue({
        code: "custom",
        path: ["note"],
        message: `Ghi chú phiên bản tối đa ${STUDIO_WORKFLOW_REVISION_NOTE_MAX} ký tự.`,
      });
      return;
    }
    if (data.action === "schedule") {
      const raw = data.scheduledForLocal ?? "";
      if (!raw) {
        ctx.addIssue({
          code: "custom",
          path: ["scheduledForLocal"],
          message: "Vui lòng chọn thời gian xuất bản.",
        });
      } else if (!parseSiteDateTimeLocal(raw)) {
        ctx.addIssue({
          code: "custom",
          path: ["scheduledForLocal"],
          message:
            "Lịch xuất bản phải theo dạng YYYY-MM-DDTHH:mm (giờ Việt Nam) và là thời điểm hợp lệ.",
        });
      }
      return;
    }
    if (data.action === "restore_revision" && !data.revisionId) {
      ctx.addIssue({
        code: "custom",
        path: ["revisionId"],
        message: "Thiếu mã phiên bản cần khôi phục.",
      });
    }
  });

export type ParseStudioWorkflowInputResult =
  | { ok: true; value: StudioWorkflowRequest }
  | { ok: false; message: string; fieldErrors?: Partial<Record<StudioWorkflowField, string>> };

function collectFieldErrors(
  issues: readonly { path: PropertyKey[]; message: string }[],
): Partial<Record<StudioWorkflowField, string>> | undefined {
  const errors: Partial<Record<StudioWorkflowField, string>> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (!isWorkflowField(key)) continue;
    errors[key] ??= issue.message;
  }
  return Object.keys(errors).length > 0 ? errors : undefined;
}

export function parseStudioWorkflowInput(input: unknown): ParseStudioWorkflowInputResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, message: "Yêu cầu thao tác không hợp lệ." };
  }
  const parsed = workflowSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = collectFieldErrors(parsed.error.issues);
    return {
      ok: false,
      message: fieldErrors
        ? "Thao tác chưa hợp lệ. Bạn kiểm tra lại các ô được đánh dấu."
        : "Yêu cầu thao tác không hợp lệ.",
      ...(fieldErrors ? { fieldErrors } : {}),
    };
  }
  const data = parsed.data;
  const value: StudioWorkflowRequest = {
    postId: data.postId,
    action: data.action,
  };
  if (data.note) value.note = data.note;
  if (data.action === "schedule") value.scheduledForLocal = data.scheduledForLocal ?? "";
  if (data.action === "restore_revision" && data.revisionId) value.revisionId = data.revisionId;
  return { ok: true, value };
}
