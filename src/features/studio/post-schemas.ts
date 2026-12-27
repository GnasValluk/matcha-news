/**
 * Validate đầu vào form tạo bài mới (P3-03) bằng Zod ở biên server.
 * File thuần (không import DB) để unit test dễ và Server Action là nơi duy nhất gọi.
 */
import { z } from "zod";
import { MAX_SLUG_LENGTH } from "@/lib/slug";
import {
  STUDIO_NEW_POST_DEK_MAX,
  STUDIO_NEW_POST_SLUG_MAX,
  STUDIO_NEW_POST_TITLE_MAX,
  STUDIO_NEW_POST_TITLE_MIN,
  type StudioNewPostField,
} from "./types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_MAX = Math.min(STUDIO_NEW_POST_SLUG_MAX, MAX_SLUG_LENGTH);

export interface NewStudioPostInput {
  title: string;
  slug: string;
  categoryId: string;
  dek: string;
}

export type ParseNewStudioPostInputResult =
  | { ok: true; value: NewStudioPostInput }
  | {
      ok: false;
      message: string;
      fieldErrors: Partial<Record<StudioNewPostField, string>>;
    };

const newPostSchema = z.object({
  title: z
    .string()
    .trim()
    .min(STUDIO_NEW_POST_TITLE_MIN, `Tiêu đề cần ít nhất ${STUDIO_NEW_POST_TITLE_MIN} ký tự.`)
    .max(STUDIO_NEW_POST_TITLE_MAX, `Tiêu đề tối đa ${STUDIO_NEW_POST_TITLE_MAX} ký tự.`),
  slug: z
    .string()
    .trim()
    .max(SLUG_MAX, `Slug tối đa ${SLUG_MAX} ký tự.`)
    .refine(
      (value) => value === "" || SLUG_PATTERN.test(value),
      "Slug chỉ gồm chữ thường, số và dấu gạch nối (ví dụ: tra-sua-mua-dong).",
    ),
  categoryId: z
    .string()
    .trim()
    .min(1, "Chọn chuyên mục chính cho bài viết.")
    .regex(UUID_PATTERN, "Chuyên mục không hợp lệ."),
  dek: z
    .string()
    .trim()
    .max(STUDIO_NEW_POST_DEK_MAX, `Mô tả ngắn tối đa ${STUDIO_NEW_POST_DEK_MAX} ký tự.`),
});

function asRawString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function isNewPostField(value: unknown): value is StudioNewPostField {
  return value === "title" || value === "slug" || value === "categoryId" || value === "dek";
}

export function parseNewStudioPostInput(input: unknown): ParseNewStudioPostInputResult {
  const record =
    input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const parsed = newPostSchema.safeParse({
    title: asRawString(record.title),
    slug: asRawString(record.slug),
    categoryId: asRawString(record.categoryId),
    dek: asRawString(record.dek),
  });

  if (parsed.success) return { ok: true, value: parsed.data };

  const fieldErrors: Partial<Record<StudioNewPostField, string>> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (isNewPostField(field) && !fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }
  if (Object.keys(fieldErrors).length === 0) {
    fieldErrors.title = "Dữ liệu nhập chưa hợp lệ.";
  }
  return {
    ok: false,
    message: "Vui lòng kiểm tra lại các trường được đánh dấu.",
    fieldErrors,
  };
}
