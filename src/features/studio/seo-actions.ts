"use server";

/**
 * Server Action lưu cấu hình SEO + slug + lịch xuất bản dự kiến (P3-06).
 * Luôn xác thực lại phiên + quyền ở server, validate Zod `.strict()` (từ chối
 * `status`/`authorId`/`contentJson`… client gửi kèm) rồi gọi mutation.
 */
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { saveStudioPostSeo } from "./seo-mutations";
import { parseStudioSeoInput } from "./seo-schemas";
import type { StudioSeoError, StudioSeoSaveResult } from "./types";

const ERROR_MESSAGES: Readonly<Record<StudioSeoError, string>> = {
  invalid_input: "Dữ liệu SEO chưa hợp lệ. Bạn kiểm tra lại các ô được đánh dấu.",
  forbidden: "Bạn không đủ quyền sửa cấu hình SEO của bài viết này.",
  not_found: "Bài viết không còn tồn tại hoặc đã bị xoá.",
  slug_taken: "Slug này đã được dùng cho bài viết khác. Hãy chọn slug khác.",
  invalid_media: "Ảnh bìa hoặc ảnh OG không hợp lệ hoặc không còn hoạt động.",
  invalid_schedule: "Thời gian lên lịch chưa hợp lệ.",
  schedule_forbidden: "Bạn không đủ quyền lên lịch xuất bản bài viết này.",
  not_ready: "Bài viết chưa đạt đủ điều kiện bắt buộc để lên lịch xuất bản.",
  db_error: "Chưa lưu được cấu hình SEO lên máy chủ. Bạn thử lại sau ít phút nhé.",
};

function errorResult(
  error: StudioSeoError,
  extra: {
    message?: string;
    fieldErrors?: StudioSeoSaveResult extends infer R
      ? R extends { ok: false; fieldErrors?: infer F }
        ? F
        : never
      : never;
    blocking?: readonly string[];
  } = {},
): StudioSeoSaveResult {
  return {
    ok: false,
    error,
    message: extra.message ?? ERROR_MESSAGES[error],
    ...(extra.fieldErrors ? { fieldErrors: extra.fieldErrors } : {}),
    ...(extra.blocking ? { blocking: extra.blocking } : {}),
  };
}

export async function saveStudioSeoAction(input: unknown): Promise<StudioSeoSaveResult> {
  // Gọi ngoài try để redirect của requireStudioUser không bị nuốt thành lỗi lưu.
  const user = await requireStudioUser();
  const actor = toAuthActor(user);

  const parsed = parseStudioSeoInput(input);
  if (!parsed.ok) {
    return errorResult("invalid_input", {
      message: parsed.message,
      ...(parsed.fieldErrors ? { fieldErrors: parsed.fieldErrors } : {}),
    });
  }

  try {
    const result = await saveStudioPostSeo(actor, parsed.value);
    if (result.ok) return result;
    return errorResult(result.error, {
      ...(result.message ? { message: result.message } : {}),
      ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
      ...(result.blocking ? { blocking: result.blocking } : {}),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`[studio] seo action failed (${name}); returning safe error.`);
    return errorResult("db_error");
  }
}
