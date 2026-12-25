/**
 * Escape chuỗi cho XML 1.0 (sitemap, RSS) và bọc CDATA an toàn cho
 * `content:encoded`.
 *
 * - Loại bỏ ký tự điều khiển C0 không hợp lệ trong XML 1.0 (giữ tab/xuống dòng).
 * - Escape cả nháy đơn/nháy kép để dùng được cho cả text lẫn attribute.
 * - CDATA tách chuỗi `]]>` theo chuẩn để không phá cấu trúc tài liệu.
 */
const INVALID_XML_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g;

export function sanitizeXmlText(value: string): string {
  return value.replace(INVALID_XML_CHARS, "");
}

export function escapeXml(value: string): string {
  return sanitizeXmlText(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function wrapCdata(value: string): string {
  return `<![CDATA[${sanitizeXmlText(value).replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
}
