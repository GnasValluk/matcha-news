"use server";

/**
 * Server Action thực hiện thao tác workflow (duyệt bài, yêu cầu sửa, lên lịch,
 * xuất bản, gỡ xuất bản, lưu trữ, lưu/khôi phục phiên bản) — P3-07.
 * Luôn xác thực lại phiên + quyền ở server, validate Zod `.strict()` rồi gọi
 * mutation; mọi lỗi trả thông báo tiếng Việt thân thiện, không lộ stack/DB.
 */
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { executeStudioWorkflow } from "./workflow-mutations";
import { parseStudioWorkflowInput } from "./workflow-schemas";
import type { StudioWorkflowError, StudioWorkflowResult } from "./types";

const ERROR_MESSAGES: Readonly<Record<StudioWorkflowError, string>> = {
  invalid_input: "Yêu cầu thao tác chưa hợp lệ. Bạn kiểm tra lại các ô được đánh dấu.",
  forbidden: "Bạn không đủ quyền thực hiện thao tác này trên bài viết.",
  not_found: "Bài viết không còn tồn tại hoặc đã bị xoá.",
  invalid_transition: "Không thể thực hiện thao tác này ở trạng thái hiện tại của bài viết.",
  not_ready: "Bài viết chưa đạt đủ điều kiện bắt buộc để xuất bản.",
  invalid_schedule: "Thời gian lên lịch chưa hợp lệ.",
  revision_not_found: "Phiên bản cần khôi phục không còn tồn tại.",
  invalid_content: "Nội dung phiên bản cũ không còn hợp lệ để khôi phục.",
  db_error: "Chưa thực hiện được thao tác lên máy chủ. Bạn thử lại sau ít phút nhé.",
};

function errorResult(
  error: StudioWorkflowError,
  extra: {
    message?: string;
    fieldErrors?: StudioWorkflowResult extends infer R
      ? R extends { ok: false; fieldErrors?: infer F }
        ? F
        : never
      : never;
    blocking?: readonly string[];
  } = {},
): StudioWorkflowResult {
  return {
    ok: false,
    error,
    message: extra.message ?? ERROR_MESSAGES[error],
    ...(extra.fieldErrors ? { fieldErrors: extra.fieldErrors } : {}),
    ...(extra.blocking ? { blocking: extra.blocking } : {}),
  };
}

export async function runStudioWorkflowAction(input: unknown): Promise<StudioWorkflowResult> {
  // Gọi ngoài try để redirect của requireStudioUser không bị nuốt thành lỗi thao tác.
  const user = await requireStudioUser();
  const actor = toAuthActor(user);

  const parsed = parseStudioWorkflowInput(input);
  if (!parsed.ok) {
    return errorResult("invalid_input", {
      message: parsed.message,
      ...(parsed.fieldErrors ? { fieldErrors: parsed.fieldErrors } : {}),
    });
  }

  try {
    const result = await executeStudioWorkflow(actor, parsed.value);
    if (result.ok) return result;
    return errorResult(result.error, {
      ...(result.message ? { message: result.message } : {}),
      ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
      ...(result.blocking ? { blocking: result.blocking } : {}),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`[studio] workflow action failed (${name}); returning safe error.`);
    return errorResult("db_error");
  }
}
