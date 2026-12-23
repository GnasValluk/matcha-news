/**
 * Tiện ích slug dùng chung (docs/03-ARCHITECTURE.md, docs/04-SEO-TRENDING.md §1.2):
 * ASCII kebab-case, chữ thường, không dấu, tối đa ~70 ký tự, không gạch nối thừa.
 * Dùng cho bài viết, category, tag, author và redirect khi đổi slug.
 */
import { normalizeSearchText } from "@/lib/search/normalize";

export const MAX_SLUG_LENGTH = 70;
export const FALLBACK_SLUG = "bai-viet";
export const DEFAULT_MAX_SLUG_ATTEMPTS = 1_000;

export interface SlugOptions {
  /** Độ dài tối đa, mặc định 70. */
  maxLength?: number;
}

export interface UniqueSlugOptions extends SlugOptions {
  /** Số lần thử hậu tố `-2`, `-3`… trước khi báo lỗi. */
  maxAttempts?: number;
  /** Slug dùng khi đầu vào không còn ký tự hợp lệ. */
  fallback?: string;
}

function resolveMaxLength(maxLength: number | undefined): number {
  const value = maxLength ?? MAX_SLUG_LENGTH;
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`Độ dài slug không hợp lệ: ${String(maxLength)}`);
  }
  return value;
}

const trimHyphens = (value: string): string => value.replace(/^-+|-+$/g, "");

/** Cắt slug tại ranh giới từ, không để gạch nối ở cuối. */
export function truncateSlug(slug: string, maxLength: number = MAX_SLUG_LENGTH): string {
  const limit = resolveMaxLength(maxLength);
  const trimmed = trimHyphens(slug);
  if (trimmed.length <= limit) return trimmed;

  const candidate = trimmed.slice(0, limit + 1);
  const lastHyphen = candidate.lastIndexOf("-");
  const cut = lastHyphen > 0 ? candidate.slice(0, lastHyphen) : trimmed.slice(0, limit);
  return trimHyphens(cut);
}

/** Chuẩn hoá chuỗi bất kỳ thành slug ASCII kebab-case; trả chuỗi rỗng nếu không còn ký tự hợp lệ. */
export function normalizeSlug(input: string, options: SlugOptions = {}): string {
  if (typeof input !== "string") {
    throw new TypeError("Slug đầu vào phải là chuỗi");
  }
  const maxLength = resolveMaxLength(options.maxLength);
  const words = normalizeSearchText(input).split(" ").filter(Boolean);
  return truncateSlug(words.join("-"), maxLength);
}

/** Tạo slug từ tiêu đề; giữ nguyên thứ tự từ, bỏ dấu và ký tự đặc biệt. */
export function toSlug(input: string, options: SlugOptions = {}): string {
  return normalizeSlug(input, options);
}

/** Slug hợp lệ: chỉ a-z, 0-9 và gạch nối đơn, không rỗng, không vượt độ dài. */
export function isValidSlug(value: string, options: SlugOptions = {}): boolean {
  if (typeof value !== "string" || value.length === 0) return false;
  const maxLength = resolveMaxLength(options.maxLength);
  return value.length <= maxLength && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

/** Thêm hậu tố `-2`, `-3`… và cắt phần gốc để tổng độ dài không vượt giới hạn. */
export function withSlugSuffix(base: string, suffix: number, options: SlugOptions = {}): string {
  if (!Number.isInteger(suffix) || suffix < 1) {
    throw new RangeError(`Hậu tố slug không hợp lệ: ${String(suffix)}`);
  }
  const maxLength = resolveMaxLength(options.maxLength);
  const root = normalizeSlug(base, { maxLength }) || FALLBACK_SLUG;
  const suffixText = `-${suffix}`;
  if (root.length + suffixText.length <= maxLength) return `${root}${suffixText}`;

  const available = maxLength - suffixText.length;
  if (available < 1) {
    throw new RangeError(`Không đủ chỗ cho hậu tố slug: ${suffixText}`);
  }
  const truncated = truncateSlug(root, available);
  if (truncated === "") {
    throw new RangeError(`Không thể tạo slug với hậu tố: ${suffixText}`);
  }
  return `${truncated}${suffixText}`;
}

/**
 * Trả slug chưa bị chiếm dụng: thử slug gốc, sau đó `-2`, `-3`… tất định.
 * `isTaken` có thể kiểm tra DB/Set; hết số lần thử thì ném `RangeError`.
 */
export function ensureUniqueSlug(
  base: string,
  isTaken: (slug: string) => boolean,
  options: UniqueSlugOptions = {},
): string {
  const maxLength = resolveMaxLength(options.maxLength);
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_SLUG_ATTEMPTS;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new RangeError(`Số lần thử slug không hợp lệ: ${String(maxAttempts)}`);
  }

  const fallback = normalizeSlug(options.fallback ?? FALLBACK_SLUG, { maxLength }) || FALLBACK_SLUG;
  const root = normalizeSlug(base, { maxLength }) || fallback;
  if (!isTaken(root)) return root;

  for (let attempt = 2; attempt <= maxAttempts; attempt += 1) {
    const candidate = withSlugSuffix(root, attempt, { maxLength });
    if (!isTaken(candidate)) return candidate;
  }
  throw new RangeError(`Không tìm được slug trống sau ${maxAttempts} lần thử`);
}
