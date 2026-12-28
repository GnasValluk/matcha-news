"use server";

/**
 * Server Action thư viện media Studio (P3-05): sửa mô tả ảnh + lưu trữ (xoá mềm).
 * Luôn xác thực lại phiên + quyền ở server, validate Zod `.strict()` và không
 * bao giờ nhận `uploaderId`/`status`/`url` từ form. Upload ảnh đi Route Handler
 * riêng (`/api/studio/media/upload`) để không vướng giới hạn body của Server Action.
 */
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { can } from "@/features/auth/permissions";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { archiveMedia, updateMediaMetadata } from "./media-mutations";
import { buildStudioMediaArchivedHref } from "./media-model";
import { parseMediaArchiveInput, parseMediaMetadataInput } from "./media-schemas";
import { STUDIO_MEDIA_PATH, type StudioMediaActionState } from "./types";

const UPDATE_ERROR_MESSAGES = {
  forbidden: "Bạn chỉ được sửa mô tả ảnh do chính mình tải lên hoặc cần quyền biên tập viên.",
  not_found: "Ảnh không còn tồn tại hoặc đã bị gỡ khỏi thư viện.",
  db_error: "Chưa lưu được mô tả ảnh. Bạn thử lại sau ít phút nhé.",
} as const;

const ARCHIVE_ERROR_MESSAGES = {
  forbidden: "Bạn chỉ được lưu trữ ảnh do chính mình tải lên hoặc cần quyền biên tập viên.",
  not_found: "Ảnh không còn tồn tại hoặc đã bị gỡ khỏi thư viện.",
  db_error: "Chưa lưu trữ được ảnh. Bạn thử lại sau ít phút nhé.",
} as const;

export async function updateStudioMediaAction(
  previousState: StudioMediaActionState,
  formData: FormData,
): Promise<StudioMediaActionState> {
  void previousState;
  // Gọi ngoài try để redirect của requireStudioUser lan ra ngoài.
  const user = await requireStudioUser();
  const actor = toAuthActor(user);
  if (!can(actor, "media:upload")) {
    return {
      status: "error",
      message: UPDATE_ERROR_MESSAGES.forbidden,
    };
  }

  const parsed = parseMediaMetadataInput({
    mediaId: formData?.get("mediaId"),
    altText: formData?.get("altText") ?? "",
    caption: formData?.get("caption") ?? "",
    credit: formData?.get("credit") ?? "",
  });
  if (!parsed.ok) {
    return {
      status: "error",
      message: parsed.message,
      ...(parsed.fieldErrors ? { fieldErrors: parsed.fieldErrors } : {}),
    };
  }

  try {
    const result = await updateMediaMetadata(actor, parsed.value);
    if (!result.ok) {
      return { status: "error", message: UPDATE_ERROR_MESSAGES[result.error] };
    }
    revalidatePath(STUDIO_MEDIA_PATH);
    return { status: "success", message: "Đã lưu mô tả ảnh." };
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`[studio] media update action failed (${name}); returning safe error.`);
    return { status: "error", message: UPDATE_ERROR_MESSAGES.db_error };
  }
}

export async function archiveStudioMediaAction(
  previousState: StudioMediaActionState,
  formData: FormData,
): Promise<StudioMediaActionState> {
  void previousState;
  const user = await requireStudioUser();
  const actor = toAuthActor(user);
  if (!can(actor, "media:upload")) {
    return { status: "error", message: ARCHIVE_ERROR_MESSAGES.forbidden };
  }

  const parsed = parseMediaArchiveInput({ mediaId: formData?.get("mediaId") });
  if (!parsed.ok) return { status: "error", message: parsed.message };

  let result: Awaited<ReturnType<typeof archiveMedia>>;
  try {
    result = await archiveMedia(actor, parsed.value.mediaId);
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`[studio] media archive action failed (${name}); returning safe error.`);
    return { status: "error", message: ARCHIVE_ERROR_MESSAGES.db_error };
  }
  if (!result.ok) {
    return { status: "error", message: ARCHIVE_ERROR_MESSAGES[result.error] };
  }
  // Chuyển sang tab Đã lưu trữ kèm id ảnh để view hiển thị thông báo tham chiếu
  // (ảnh đang dùng không bị xoá cứng; ảnh không dùng sẽ được dọn sau 30 ngày).
  redirect(buildStudioMediaArchivedHref(parsed.value.mediaId));
}
