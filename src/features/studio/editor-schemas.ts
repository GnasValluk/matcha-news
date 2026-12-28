/**
 * Validate payload autosave từ trình soạn thảo (P3-04) bằng Zod ở biên server.
 * Chỉ nhận đúng các trường nội dung: `postId`, `expectedVersion`, `title?`,
 * `dek?`, `contentJson`. Mọi trường quyền/HTML (`contentHtml`, `status`,
 * `authorId`, `visibility`, `publishedAt`, `slug`…) bị từ chối vì `.strict()`.
 */
import { z } from "zod";
import {
  STUDIO_POST_EDIT_DEK_MAX,
  STUDIO_POST_EDIT_TITLE_MAX,
  type StudioAutosaveRequest,
} from "./types";

const MAX_EXPECTED_VERSION = 1_000_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const autosaveSchema = z
  .object({
    postId: z.string().trim().regex(UUID_PATTERN, "Mã bài viết không hợp lệ."),
    expectedVersion: z
      .number()
      .int("Phiên bản phải là số nguyên.")
      .min(1, "Phiên bản phải lớn hơn 0.")
      .max(MAX_EXPECTED_VERSION, "Phiên bản vượt giới hạn."),
    title: z
      .string()
      .trim()
      .max(STUDIO_POST_EDIT_TITLE_MAX, `Tiêu đề tối đa ${STUDIO_POST_EDIT_TITLE_MAX} ký tự.`)
      .optional(),
    dek: z
      .string()
      .trim()
      .max(STUDIO_POST_EDIT_DEK_MAX, `Mô tả ngắn tối đa ${STUDIO_POST_EDIT_DEK_MAX} ký tự.`)
      .optional(),
    contentJson: z.unknown(),
  })
  .strict();

export type ParseAutosaveInputResult =
  | { ok: true; value: StudioAutosaveRequest }
  | { ok: false; message: string };

export function parseAutosaveStudioPostInput(input: unknown): ParseAutosaveInputResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, message: "Dữ liệu lưu bài không hợp lệ." };
  }
  const parsed = autosaveSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Dữ liệu lưu bài không hợp lệ." };
  }
  const value: StudioAutosaveRequest = {
    postId: parsed.data.postId,
    expectedVersion: parsed.data.expectedVersion,
    contentJson: parsed.data.contentJson,
    ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
    ...(parsed.data.dek !== undefined ? { dek: parsed.data.dek } : {}),
  };
  return { ok: true, value };
}
