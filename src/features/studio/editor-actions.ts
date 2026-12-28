"use server";

/**
 * Server Action autosave trình soạn thảo Studio (P3-04).
 * Luôn xác thực lại phiên + quyền ở server, validate Zod `.strict()` (từ chối
 * mọi trường quyền/HTML lạ) rồi gọi mutation tự compile nội dung từ JSON.
 */
import { can } from "@/features/auth/permissions";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { saveStudioPostDraft } from "./editor-mutations";
import { parseAutosaveStudioPostInput } from "./editor-schemas";
import type { StudioAutosaveError, StudioAutosaveResult } from "./types";

const ERROR_MESSAGES: Readonly<Record<StudioAutosaveError, string>> = {
  invalid_input: "Dữ liệu lưu bài không hợp lệ. Bạn thử lại sau khi tải lại trang.",
  forbidden: "Bạn không đủ quyền sửa bài viết này.",
  not_found: "Bài viết không còn tồn tại hoặc đã bị xoá.",
  invalid_content:
    "Nội dung có phần chưa hợp lệ (liên kết, ảnh, bảng hoặc nhúng ngoài allowlist) nên chưa được lưu.",
  conflict: "Bài viết đã được thay đổi ở nơi khác. Tải lại trang để xem bản mới nhất trước khi sửa tiếp.",
  db_error: "Chưa lưu được lên máy chủ. Bạn thử lại sau ít phút nhé.",
};

function errorResult(
  error: StudioAutosaveError,
  extra: { currentVersion?: number } = {},
): StudioAutosaveResult {
  return {
    ok: false,
    error,
    message: ERROR_MESSAGES[error],
    ...(extra.currentVersion !== undefined ? { currentVersion: extra.currentVersion } : {}),
  };
}

export async function autosaveStudioPostAction(input: unknown): Promise<StudioAutosaveResult> {
  // Gọi ngoài try để redirect của requireStudioUser không bị nuốt thành lỗi lưu.
  const user = await requireStudioUser();
  const actor = toAuthActor(user);
  if (!can(actor, "post:create")) return errorResult("forbidden");

  const parsed = parseAutosaveStudioPostInput(input);
  if (!parsed.ok) {
    return { ok: false, error: "invalid_input", message: parsed.message };
  }

  try {
    const result = await saveStudioPostDraft(actor, parsed.value);
    if (result.ok) return result;
    return errorResult(result.error, {
      ...(result.currentVersion !== undefined ? { currentVersion: result.currentVersion } : {}),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`[studio] autosave action failed (${name}); returning safe error.`);
    return errorResult("db_error");
  }
}
