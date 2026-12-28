/**
 * Hàm thuần cho thư viện media Studio (P3-05) — dùng chung ở server, client
 * leaf và unit test. Không import DB/sharp/session/DOM.
 *
 * - Kiểm tra ảnh nguồn bằng magic bytes (không tin phần mở rộng/Content-Type):
 *   nhận PNG, JPEG, WebP, AVIF, GIF; chặn SVG, tệp thực thi và định dạng lạ.
 * - Dùng cùng bộ thông báo tiếng Việt ở client (phản hồi nhanh) và server
 *   (nguồn sự thật).
 * - Đọc/ghi query string danh sách media lenient, giữ URL sạch ở trang 1.
 */
import { parsePositiveInt } from "@/lib/pagination";
import {
  STUDIO_MEDIA_ALT_MAX,
  STUDIO_MEDIA_ALLOWED_MIME_TYPES,
  STUDIO_MEDIA_ARCHIVED_PARAM,
  STUDIO_MEDIA_MAX_BYTES,
  STUDIO_MEDIA_MAX_DIMENSION,
  STUDIO_MEDIA_MAX_QUERY,
  STUDIO_MEDIA_PATH,
  type StudioMediaListFilters,
  type StudioMediaListParams,
  type StudioMediaStatus,
} from "./types";

export type RasterImageMime = (typeof STUDIO_MEDIA_ALLOWED_MIME_TYPES)[number];

export const MEDIA_UNSUPPORTED_MESSAGE =
  "Định dạng ảnh không được hỗ trợ. Chỉ nhận ảnh PNG, JPEG, WebP, AVIF hoặc GIF (không nhận SVG).";
export const MEDIA_SVG_MESSAGE =
  "Không chấp nhận ảnh SVG vì lý do bảo mật. Hãy xuất ảnh sang PNG, JPEG hoặc WebP rồi tải lại.";
export const MEDIA_EXECUTABLE_MESSAGE =
  "Không chấp nhận tệp thực thi hoặc mã lệnh. Chỉ nhận ảnh PNG, JPEG, WebP, AVIF hoặc GIF.";
export const MEDIA_EMPTY_MESSAGE = "Tệp rỗng. Hãy chọn ảnh khác.";
export const MEDIA_INVALID_IMAGE_MESSAGE =
  "Tệp không phải ảnh hợp lệ hoặc đã bị hỏng. Hãy chọn ảnh khác.";
export const MEDIA_ANIMATED_MESSAGE =
  "Ảnh động (nhiều khung hình) chưa được hỗ trợ. Hãy dùng ảnh tĩnh.";
export const MEDIA_DIMENSION_MESSAGE = `Ảnh vượt quá kích thước tối đa ${STUDIO_MEDIA_MAX_DIMENSION}px mỗi chiều. Hãy thu nhỏ ảnh rồi tải lại.`;

const EXECUTABLE_EXTENSIONS: ReadonlySet<string> = new Set([
  "exe",
  "dll",
  "bat",
  "cmd",
  "com",
  "scr",
  "msi",
  "ps1",
  "sh",
  "bash",
  "js",
  "mjs",
  "cjs",
  "php",
  "jar",
  "html",
  "htm",
]);

const IMAGE_EXTENSIONS: ReadonlySet<string> = new Set(["png", "jpg", "jpeg", "webp", "avif", "gif"]);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STORAGE_PATH_PATTERN = /^uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

export function isStudioMediaId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function isMediaStoragePath(value: unknown): value is string {
  return typeof value === "string" && STORAGE_PATH_PATTERN.test(value);
}

/** Tên tệp UUID cố định trong bucket `media`; phần mở rộng luôn `.webp`. */
export function buildMediaStoragePath(uuid: string): string {
  if (!isStudioMediaId(uuid)) {
    throw new RangeError("Mã tệp media phải là UUID hợp lệ.");
  }
  return `uploads/${uuid.toLowerCase()}.webp`;
}

export function formatMediaMimeLabel(mimeType: string): string {
  const normalized = mimeType.trim().toLowerCase();
  if (normalized === "image/webp") return "WebP";
  if (normalized === "image/png") return "PNG";
  if (normalized === "image/jpeg" || normalized === "image/jpg") return "JPEG";
  if (normalized === "image/avif") return "AVIF";
  if (normalized === "image/gif") return "GIF";
  if (normalized === "image/svg+xml") return "SVG";
  return normalized.replace(/^image\//, "").toUpperCase() || "Không rõ";
}

/** Ảnh SVG nội bộ (media mẫu) không đi qua next/image — cần nhận diện theo MIME hoặc đuôi tệp. */
export function isSvgMediaUrl(url: string, mimeType: string): boolean {
  if (mimeType.trim().toLowerCase() === "image/svg+xml") return true;
  return /\.svg(?:[?#].*)?$/i.test(url.trim());
}

export function formatMediaBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1).replace(".", ",")} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

export function mediaTooLargeMessage(sizeBytes: number): string {
  return `Ảnh vượt quá giới hạn 8MB (tệp của bạn nặng ${formatMediaBytes(sizeBytes)}). Hãy nén hoặc chọn ảnh nhỏ hơn.`;
}

function hasSignature(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  for (let index = 0; index < signature.length; index += 1) {
    if (bytes[offset + index] !== signature[index]) return false;
  }
  return true;
}

function asciiAt(bytes: Uint8Array, offset: number, text: string): boolean {
  if (bytes.length < offset + text.length) return false;
  for (let index = 0; index < text.length; index += 1) {
    if (bytes[offset + index] !== text.charCodeAt(index)) return false;
  }
  return true;
}

/** Nhận diện ảnh raster bằng magic bytes; trả `null` với SVG/tệp thực thi/định dạng lạ. */
export function sniffRasterImageMime(bytes: Uint8Array): RasterImageMime | null {
  if (hasSignature(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (hasSignature(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (asciiAt(bytes, 0, "GIF87a") || asciiAt(bytes, 0, "GIF89a")) return "image/gif";
  if (asciiAt(bytes, 0, "RIFF") && asciiAt(bytes, 8, "WEBP")) return "image/webp";
  // AVIF: hộp ISO BMFF `ftyp` + brand `avif`/`avis` (major brand hoặc compatible brand kế tiếp).
  if (asciiAt(bytes, 4, "ftyp")) {
    for (const offset of [8, 16, 20, 24]) {
      if (asciiAt(bytes, offset, "avif") || asciiAt(bytes, offset, "avis")) return "image/avif";
    }
  }
  return null;
}

function asciiHead(bytes: Uint8Array, maxLength: number): string {
  // Bỏ BOM UTF-8 (EF BB BF) hoặc UTF-16 (FF FE / FE FF) trước khi đọc chuỗi ASCII;
  // byte NUL của UTF-16 bị loại để vẫn thấy thẻ `<svg` bên trong.
  let offset = 0;
  if (hasSignature(bytes, [0xef, 0xbb, 0xbf])) offset = 3;
  else if (hasSignature(bytes, [0xff, 0xfe]) || hasSignature(bytes, [0xfe, 0xff])) offset = 2;
  const limit = Math.min(bytes.length, offset + maxLength);
  let text = "";
  for (let index = offset; index < limit; index += 1) {
    const code = bytes[index] ?? 0;
    text += code === 0 ? "" : String.fromCharCode(code);
  }
  return text.trimStart().toLowerCase();
}

/** Phát hiện SVG theo nội dung (bỏ qua BOM/khoảng trắng, không tin tên tệp). */
export function looksLikeSvgBytes(bytes: Uint8Array): boolean {
  const head = asciiHead(bytes, 1024);
  return head.startsWith("<") && head.includes("<svg");
}

/** Dấu hiệu tệp thực thi/mã lệnh phổ biến (PE, ELF, Mach-O, Java class, shebang). */
export function looksLikeExecutableBytes(bytes: Uint8Array): boolean {
  if (asciiAt(bytes, 0, "#!")) return true;
  if (hasSignature(bytes, [0x4d, 0x5a])) return true; // MZ (PE)
  if (hasSignature(bytes, [0x7f, 0x45, 0x4c, 0x46])) return true; // ELF
  if (
    hasSignature(bytes, [0xcf, 0xfa, 0xed, 0xfe]) ||
    hasSignature(bytes, [0xfe, 0xed, 0xfa, 0xcf]) ||
    hasSignature(bytes, [0xce, 0xfa, 0xed, 0xfe]) ||
    hasSignature(bytes, [0xfe, 0xed, 0xfa, 0xce])
  ) {
    return true;
  }
  if (hasSignature(bytes, [0xca, 0xfe, 0xba, 0xbe])) return true; // Java class
  return false;
}

function fileExtension(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  return dot >= 0 ? base.slice(dot + 1).toLowerCase() : "";
}

export type MediaUploadRejectReason =
  | "empty"
  | "too_large"
  | "svg"
  | "executable"
  | "unsupported";

export type MediaUploadValidation =
  | { ok: true; mime: RasterImageMime }
  | { ok: false; reason: MediaUploadRejectReason; message: string };

/**
 * Kiểm tra nhanh ở client (tên/dung lượng/Content-Type do trình duyệt khai).
 * Chỉ để phản hồi sớm; server luôn kiểm tra lại magic bytes trên nội dung thật.
 */
export function validateSelectedMediaFile(file: {
  name: string;
  size: number;
  type: string;
}): string | null {
  if (!Number.isFinite(file.size) || file.size <= 0) return MEDIA_EMPTY_MESSAGE;
  if (file.size > STUDIO_MEDIA_MAX_BYTES) return mediaTooLargeMessage(file.size);
  const ext = fileExtension(file.name);
  if (ext === "svg" || file.type.toLowerCase() === "image/svg+xml") return MEDIA_SVG_MESSAGE;
  if (EXECUTABLE_EXTENSIONS.has(ext)) return MEDIA_EXECUTABLE_MESSAGE;
  const declared = file.type.trim().toLowerCase();
  const allowedDeclared =
    declared === "" ||
    declared === "image/jpg" ||
    (STUDIO_MEDIA_ALLOWED_MIME_TYPES as readonly string[]).includes(declared);
  if (!allowedDeclared) return MEDIA_UNSUPPORTED_MESSAGE;
  if (ext !== "" && !IMAGE_EXTENSIONS.has(ext) && !allowedDeclared) {
    return MEDIA_UNSUPPORTED_MESSAGE;
  }
  return null;
}

/** Xác thực ảnh nguồn bằng magic bytes — nguồn sự thật ở server (Route Handler). */
export function validateMediaUploadBuffer(input: {
  bytes: Uint8Array;
  size?: number;
  fileName?: string;
}): MediaUploadValidation {
  const size = input.size ?? input.bytes.byteLength;
  if (size <= 0 || input.bytes.byteLength === 0) {
    return { ok: false, reason: "empty", message: MEDIA_EMPTY_MESSAGE };
  }
  if (size > STUDIO_MEDIA_MAX_BYTES) {
    return { ok: false, reason: "too_large", message: mediaTooLargeMessage(size) };
  }
  const ext = fileExtension(input.fileName ?? "");
  if (ext === "svg" || looksLikeSvgBytes(input.bytes)) {
    return { ok: false, reason: "svg", message: MEDIA_SVG_MESSAGE };
  }
  if (EXECUTABLE_EXTENSIONS.has(ext) || looksLikeExecutableBytes(input.bytes)) {
    return { ok: false, reason: "executable", message: MEDIA_EXECUTABLE_MESSAGE };
  }
  const mime = sniffRasterImageMime(input.bytes);
  if (!mime) {
    return { ok: false, reason: "unsupported", message: MEDIA_UNSUPPORTED_MESSAGE };
  }
  return { ok: true, mime };
}

export interface InspectedImageMeta {
  width?: number | null;
  height?: number | null;
  pages?: number | null;
  format?: string | null;
}

export type InspectedImageValidation =
  | { ok: true }
  | { ok: false; error: "invalid_image" | "too_large_dimensions" | "animated_unsupported"; message: string };

const SHARP_ALLOWED_FORMATS: ReadonlySet<string> = new Set(["jpeg", "png", "webp", "gif", "heif", "avif"]);

/** Kiểm tra metadata ảnh (đọc từ header bằng sharp trước khi decode toàn bộ). */
export function validateInspectedImage(meta: InspectedImageMeta): InspectedImageValidation {
  const { width, height, pages, format } = meta;
  if (
    typeof width !== "number" ||
    !Number.isInteger(width) ||
    typeof height !== "number" ||
    !Number.isInteger(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return { ok: false, error: "invalid_image", message: MEDIA_INVALID_IMAGE_MESSAGE };
  }
  if (typeof format !== "string" || !SHARP_ALLOWED_FORMATS.has(format.toLowerCase())) {
    return { ok: false, error: "invalid_image", message: MEDIA_UNSUPPORTED_MESSAGE };
  }
  if (typeof pages === "number" && Number.isFinite(pages) && pages > 1) {
    return { ok: false, error: "animated_unsupported", message: MEDIA_ANIMATED_MESSAGE };
  }
  if (width > STUDIO_MEDIA_MAX_DIMENSION || height > STUDIO_MEDIA_MAX_DIMENSION) {
    return {
      ok: false,
      error: "too_large_dimensions",
      message: `Ảnh có kích thước ${width}×${height}px, vượt quá giới hạn ${STUDIO_MEDIA_MAX_DIMENSION}px mỗi chiều. Hãy thu nhỏ ảnh rồi tải lại.`,
    };
  }
  return { ok: true };
}

/* ----- Bộ lọc / URL danh sách media --------------------------------------- */

export type RawStudioMediaSearchParams = Readonly<
  Record<string, string | string[] | undefined>
>;

function firstParam(raw: RawStudioMediaSearchParams | undefined, key: string): string {
  if (!raw) return "";
  const value = raw[key];
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value.find((entry): entry is string => typeof entry === "string") ?? "";
  }
  return "";
}

const MAX_MEDIA_PAGE = 9_999;

/** Đọc query string lenient: giá trị sai bị bỏ qua thay vì làm lỗi trang. */
export function parseStudioMediaListParams(
  raw: RawStudioMediaSearchParams | undefined,
): StudioMediaListParams {
  const rawStatus = firstParam(raw, "status");
  const status: StudioMediaStatus = rawStatus === "archived" ? "archived" : "active";
  const q = firstParam(raw, "q").trim().slice(0, STUDIO_MEDIA_MAX_QUERY);
  const parsedPage = parsePositiveInt(firstParam(raw, "page"));
  const page = parsedPage === null ? 1 : Math.min(parsedPage, MAX_MEDIA_PAGE);
  return { status, q, page };
}

/** URL danh sách media giữ bộ lọc; trang 1 bỏ `page` để URL gọn. */
export function buildStudioMediaListHref(
  filters: Pick<StudioMediaListFilters, "status" | "q">,
  page = 1,
): string {
  const params = new URLSearchParams();
  if (filters.status === "archived") params.set("status", "archived");
  const q = filters.q.trim();
  if (q !== "") params.set("q", q);
  if (Number.isInteger(page) && page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${STUDIO_MEDIA_PATH}?${query}` : STUDIO_MEDIA_PATH;
}

export function hasActiveStudioMediaFilters(filters: StudioMediaListFilters): boolean {
  return filters.status !== "active" || filters.q.trim() !== "";
}

/** Đọc `?luu-tru=<uuid>` sau khi lưu trữ ảnh; giá trị lạ bị bỏ qua. */
export function parseStudioMediaArchiveNoticeId(
  raw: RawStudioMediaSearchParams | undefined,
): string | null {
  const value = firstParam(raw, STUDIO_MEDIA_ARCHIVED_PARAM).trim();
  return isStudioMediaId(value) ? value : null;
}

/** Sau khi lưu trữ: về tab Đã lưu trữ kèm id ảnh để hiển thị thông báo tham chiếu. */
export function buildStudioMediaArchivedHref(mediaId: string): string {
  const base = `${STUDIO_MEDIA_PATH}?status=archived`;
  if (!isStudioMediaId(mediaId)) return base;
  return `${base}&${STUDIO_MEDIA_ARCHIVED_PARAM}=${mediaId}`;
}

/** Alt gửi kèm khi upload: chuẩn hoá cắt khoảng trắng, bỏ rỗng. */
export function normalizeOptionalAltText(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.length > STUDIO_MEDIA_ALT_MAX ? trimmed.slice(0, STUDIO_MEDIA_ALT_MAX).trimEnd() : trimmed;
}
