/**
 * Render JSON-LD an toàn: serialize rồi thay `<` bằng `\u003c` để dữ liệu
 * không thể đóng thẻ script; `\u2028`/`\u2029` tránh lỗi parser JS cũ.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export interface JsonLdProps {
  data: unknown;
}

/** Thẻ script JSON-LD dùng chung cho Breadcrumb, Article, WebSite… (P2-10 mở rộng). */
export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
