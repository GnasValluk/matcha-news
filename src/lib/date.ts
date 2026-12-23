/**
 * Tiện ích ngày giờ dùng chung (docs/AGENTS.md §3): lưu UTC, hiển thị theo
 * Asia/Ho_Chi_Minh, JSON-LD dùng ISO 8601 kèm offset +07:00.
 * Việt Nam không có quy ước giờ mùa hè nên offset cố định +07:00 là chính xác.
 */
export const SITE_TIME_ZONE = "Asia/Ho_Chi_Minh";
export const SITE_UTC_OFFSET = "+07:00";
const SITE_OFFSET_MS = 7 * 60 * 60 * 1000;

export type DateInput = Date | string | number;

function toValidDate(input: DateInput): Date {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Ngày không hợp lệ: ${String(input)}`);
  }
  return date;
}

function siteParts(input: DateInput): Record<Intl.DateTimeFormatPartTypes, string> {
  const formatter = new Intl.DateTimeFormat("vi-VN", {
    timeZone: SITE_TIME_ZONE,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(toValidDate(input));
  const result = {} as Record<Intl.DateTimeFormatPartTypes, string>;
  for (const part of parts) {
    if (part.type !== "literal") result[part.type] = part.value;
  }
  return result;
}

const capitalizeFirst = (value: string): string =>
  value.length > 0 ? value.charAt(0).toLocaleUpperCase("vi-VN") + value.slice(1) : value;

/** "22/12/2026" — ngày ngắn dùng cho meta thẻ bài, danh sách. */
export function formatDateShort(input: DateInput): string {
  const { day, month, year } = siteParts(input);
  return `${day}/${month}/${year}`;
}

/** "Thứ Ba, 22 tháng 12, 2026" — dùng cho masthead, trang bài viết. */
export function formatDateLong(input: DateInput): string {
  const { weekday, day, month, year } = siteParts(input);
  return `${capitalizeFirst(weekday)}, ${Number(day)} tháng ${Number(month)}, ${year}`;
}

/** "10:14" — giờ 24h theo Asia/Ho_Chi_Minh. */
export function formatTime(input: DateInput): string {
  const { hour, minute } = siteParts(input);
  return `${hour}:${minute}`;
}

/** "22/12/2026 · 10:14" — meta ngày giờ đầy đủ cho chuyên mục, tìm kiếm. */
export function formatDateTime(input: DateInput): string {
  return `${formatDateShort(input)} · ${formatTime(input)}`;
}

/**
 * ISO 8601 kèm offset cố định +07:00 cho JSON-LD (`datePublished`,
 * `dateModified`) — ví dụ "2026-12-22T10:14:18+07:00".
 */
export function toSiteIsoString(input: DateInput): string {
  const shifted = new Date(toValidDate(input).getTime() + SITE_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  const hour = String(shifted.getUTCHours()).padStart(2, "0");
  const minute = String(shifted.getUTCMinutes()).padStart(2, "0");
  const second = String(shifted.getUTCSeconds()).padStart(2, "0");
  return `${year}-${month}-${day}T${hour}:${minute}:${second}${SITE_UTC_OFFSET}`;
}

/** Chuẩn hoá về chuỗi ISO UTC để lưu DB / so sánh ổn định. */
export function toUtcIsoString(input: DateInput): string {
  return toValidDate(input).toISOString();
}

/** Đổi input ngày giờ thành Date; trả `null` nếu không hợp lệ (không ném lỗi). */
export function parseDateOrNull(input: DateInput): Date | null {
  const date = input instanceof Date ? input : new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Ngày hiện tại — gom một chỗ để component không tự gọi new Date(). */
export function getCurrentDate(): Date {
  return new Date();
}

/** Năm hiện tại theo giờ Việt Nam (dòng bản quyền footer). */
export function getCurrentSiteYear(): number {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: SITE_TIME_ZONE,
      year: "numeric",
    }).format(getCurrentDate()),
  );
}
