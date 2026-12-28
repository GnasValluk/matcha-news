/**
 * Validate dữ liệu media Studio (P3-05) bằng Zod ở biên server.
 *
 * - `parseMediaMetadataInput`: form sửa `altText`/`caption`/`credit` — `.strict()`
 *   từ chối mọi trường quyền/hệ thống lạ (`uploaderId`, `status`, `url`…).
 * - `parseMediaArchiveInput`: chỉ nhận `mediaId` UUID.
 * - `parseMediaUploadMetadata`: metadata tuỳ chọn gửi kèm multipart khi upload.
 */
import { z } from "zod";
import {
  STUDIO_MEDIA_ALT_MAX,
  STUDIO_MEDIA_CAPTION_MAX,
  STUDIO_MEDIA_CREDIT_MAX,
  type StudioMediaField,
} from "./types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const mediaIdSchema = z.string().trim().regex(UUID_PATTERN, "Mã ảnh không hợp lệ.");

const altTextSchema = z
  .string()
  .trim()
  .max(STUDIO_MEDIA_ALT_MAX, `Mô tả ảnh tối đa ${STUDIO_MEDIA_ALT_MAX} ký tự.`);
const captionSchema = z
  .string()
  .trim()
  .max(STUDIO_MEDIA_CAPTION_MAX, `Chú thích ảnh tối đa ${STUDIO_MEDIA_CAPTION_MAX} ký tự.`);
const creditSchema = z
  .string()
  .trim()
  .max(STUDIO_MEDIA_CREDIT_MAX, `Nguồn ảnh tối đa ${STUDIO_MEDIA_CREDIT_MAX} ký tự.`);

const metadataSchema = z
  .object({
    mediaId: mediaIdSchema,
    altText: altTextSchema,
    caption: captionSchema,
    credit: creditSchema,
  })
  .strict();

const archiveSchema = z.object({ mediaId: mediaIdSchema }).strict();

export interface StudioMediaMetadataInput {
  mediaId: string;
  altText: string;
  caption: string;
  credit: string;
}

export interface StudioMediaUploadMetadata {
  altText: string;
  caption: string;
  credit: string;
}

export type ParseMediaMetadataResult =
  | { ok: true; value: StudioMediaMetadataInput }
  | { ok: false; message: string; fieldErrors?: Partial<Record<StudioMediaField, string>> };

export type ParseMediaArchiveResult =
  | { ok: true; value: { mediaId: string } }
  | { ok: false; message: string };

export type ParseMediaUploadMetadataResult =
  | { ok: true; value: StudioMediaUploadMetadata }
  | { ok: false; message: string };

function asRecord(input: unknown): Record<string, unknown> | null {
  return input && typeof input === "object" && !Array.isArray(input)
    ? (input as Record<string, unknown>)
    : null;
}

function collectFieldErrors(
  issues: readonly { path: PropertyKey[]; message: string }[],
): Partial<Record<StudioMediaField, string>> | undefined {
  const errors: Partial<Record<StudioMediaField, string>> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (key === "altText" || key === "caption" || key === "credit") {
      errors[key] ??= issue.message;
    }
  }
  return Object.keys(errors).length > 0 ? errors : undefined;
}

export function parseMediaMetadataInput(input: unknown): ParseMediaMetadataResult {
  if (!asRecord(input)) {
    return { ok: false, message: "Dữ liệu ảnh không hợp lệ." };
  }
  const parsed = metadataSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = collectFieldErrors(parsed.error.issues);
    const onlyFieldsInvalid =
      fieldErrors !== undefined && parsed.error.issues.every((issue) => issue.path[0] !== "mediaId");
    return {
      ok: false,
      message: onlyFieldsInvalid
        ? "Thông tin ảnh chưa hợp lệ. Bạn kiểm tra lại các ô được đánh dấu."
        : "Dữ liệu ảnh không hợp lệ.",
      ...(fieldErrors ? { fieldErrors } : {}),
    };
  }
  return { ok: true, value: parsed.data };
}

export function parseMediaArchiveInput(input: unknown): ParseMediaArchiveResult {
  if (!asRecord(input)) return { ok: false, message: "Dữ liệu ảnh không hợp lệ." };
  const parsed = archiveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Mã ảnh không hợp lệ." };
  return { ok: true, value: parsed.data };
}

function optionalTrimmedString(value: unknown, schema: z.ZodString): { ok: true; value: string } | { ok: false; message: string } {
  if (value === null || value === undefined) return { ok: true, value: "" };
  if (typeof value !== "string") return { ok: false, message: "Thông tin ảnh không hợp lệ." };
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Thông tin ảnh không hợp lệ." };
  }
  return { ok: true, value: parsed.data };
}

/** Metadata tuỳ chọn kèm upload: bỏ trống được, vượt độ dài bị từ chối rõ ràng. */
export function parseMediaUploadMetadata(input: unknown): ParseMediaUploadMetadataResult {
  const record = asRecord(input) ?? {};
  const alt = optionalTrimmedString(record.altText, altTextSchema);
  if (!alt.ok) return alt;
  const caption = optionalTrimmedString(record.caption, captionSchema);
  if (!caption.ok) return caption;
  const credit = optionalTrimmedString(record.credit, creditSchema);
  if (!credit.ok) return credit;
  return {
    ok: true,
    value: { altText: alt.value, caption: caption.value, credit: credit.value },
  };
}
