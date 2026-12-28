/**
 * Tiền xử lý ảnh upload media Studio (P3-05, server-only):
 * đọc metadata bằng sharp trước khi decode toàn bộ (chặn ảnh > 6000px/animated),
 * tự xoay theo EXIF, thu về tối đa 2400px (không phóng to) rồi re-encode WebP
 * chất lượng 82 + tạo `blur_data_url` nhỏ. Magic bytes đã được kiểm ở handler.
 */
import sharp from "sharp";
import { MEDIA_INVALID_IMAGE_MESSAGE, validateInspectedImage } from "./media-model";
import {
  STUDIO_MEDIA_BLUR_WIDTH,
  STUDIO_MEDIA_OUTPUT_MAX_DIMENSION,
  STUDIO_MEDIA_WEBP_QUALITY,
} from "./types";

// 6000×6000 = 36MP < 40MP: chặn decompression bomb ngay cả khi header khai nhỏ.
const MAX_INPUT_PIXELS = 40_000_000;
const BLUR_WEBP_QUALITY = 40;

export interface ProcessedMediaImage {
  buffer: Buffer;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: "image/webp";
  blurDataUrl: string;
}

export type ProcessMediaResult =
  | { ok: true; image: ProcessedMediaImage }
  | {
      ok: false;
      error: "invalid_image" | "too_large_dimensions" | "animated_unsupported";
      message: string;
    };

export async function processMediaImage(bytes: Uint8Array): Promise<ProcessMediaResult> {
  try {
    const meta = await sharp(bytes, {
      failOn: "error",
      animated: true,
      limitInputPixels: MAX_INPUT_PIXELS,
    }).metadata();
    const check = validateInspectedImage(meta);
    if (!check.ok) return { ok: false, error: check.error, message: check.message };

    const { data, info } = await sharp(bytes, {
      failOn: "error",
      limitInputPixels: MAX_INPUT_PIXELS,
    })
      .rotate()
      .resize({
        width: STUDIO_MEDIA_OUTPUT_MAX_DIMENSION,
        height: STUDIO_MEDIA_OUTPUT_MAX_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: STUDIO_MEDIA_WEBP_QUALITY })
      .toBuffer({ resolveWithObject: true });

    if (!data || data.byteLength <= 0 || info.width <= 0 || info.height <= 0) {
      return { ok: false, error: "invalid_image", message: MEDIA_INVALID_IMAGE_MESSAGE };
    }

    const blurBuffer = await sharp(data)
      .resize({ width: STUDIO_MEDIA_BLUR_WIDTH, withoutEnlargement: true })
      .webp({ quality: BLUR_WEBP_QUALITY })
      .toBuffer();
    const blurDataUrl = `data:image/webp;base64,${blurBuffer.toString("base64")}`;

    return {
      ok: true,
      image: {
        buffer: data,
        width: info.width,
        height: info.height,
        sizeBytes: data.byteLength,
        mimeType: "image/webp",
        blurDataUrl,
      },
    };
  } catch {
    return { ok: false, error: "invalid_image", message: MEDIA_INVALID_IMAGE_MESSAGE };
  }
}
