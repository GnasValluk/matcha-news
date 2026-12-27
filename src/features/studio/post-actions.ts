"use server";

/**
 * Server Action tạo bản nháp bài viết (P3-03).
 * Luôn xác thực lại phiên + quyền ở server, validate Zod và chỉ ghi `draft`.
 * Không nhận `status`, `authorId` hay bất kỳ trường quyền nào từ form.
 */
import { redirect } from "next/navigation";
import { can } from "@/features/auth/permissions";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { parseNewStudioPostInput } from "./post-schemas";
import { createStudioDraft } from "./posts-mutations";
import {
  STUDIO_POSTS_CREATED_PARAM,
  STUDIO_POSTS_CREATED_VALUE,
  STUDIO_POSTS_PATH,
  type StudioNewPostActionState,
} from "./types";

const GENERIC_CREATE_ERROR = "Chưa tạo được bản nháp. Bạn thử lại sau ít phút nhé.";

export async function createStudioPostAction(
  previousState: StudioNewPostActionState,
  formData: FormData,
): Promise<StudioNewPostActionState> {
  void previousState;
  const user = await requireStudioUser();
  const actor = toAuthActor(user);
  if (!can(actor, "post:create")) {
    return {
      status: "error",
      field: "form",
      message: "Bạn không đủ quyền tạo bài viết trong Studio.",
    };
  }

  const parsed = parseNewStudioPostInput({
    title: formData?.get("title"),
    slug: formData?.get("slug"),
    categoryId: formData?.get("categoryId"),
    dek: formData?.get("dek"),
  });
  if (!parsed.ok) {
    return {
      status: "error",
      message: parsed.message,
      fieldErrors: parsed.fieldErrors,
    };
  }

  const result = await createStudioDraft(actor, parsed.value);
  if (!result.ok) {
    if (result.error === "forbidden") {
      return {
        status: "error",
        field: "form",
        message: "Bạn không đủ quyền tạo bài viết trong Studio.",
      };
    }
    if (result.error === "category_not_found") {
      return {
        status: "error",
        field: "categoryId",
        message: "Chuyên mục đã chọn không còn tồn tại. Bạn chọn lại chuyên mục khác nhé.",
        fieldErrors: { categoryId: "Chuyên mục không còn tồn tại." },
      };
    }
    return { status: "error", field: "form", message: GENERIC_CREATE_ERROR };
  }

  redirect(
    `${STUDIO_POSTS_PATH}?${STUDIO_POSTS_CREATED_PARAM}=${STUDIO_POSTS_CREATED_VALUE}`,
  );
}
