import { cn } from "@/components/ui/cn";

export interface ProseProps {
  /** HTML đã dựng từ allowlist renderer (`renderTiptapDoc`) ở tầng model — không phải chuỗi thô từ client. */
  html: string;
  /** Bật drop cap khi đoạn mở đầu là chữ cái Unicode hợp lệ (model đã kiểm). */
  dropCap?: boolean;
  /** id cho vùng thân bài (ReadingProgress đo theo phần tử này). */
  id?: string;
  className?: string;
}

/** Thân bài đã định dạng: heading, đoạn, link, danh sách, trích dẫn, hình, bảng, callout, nguồn. */
export function Prose({ html, dropCap = false, id, className }: ProseProps) {
  if (!html) return null;
  return (
    <div
      id={id}
      className={cn("article-prose", dropCap && "article-prose--dropcap", className)}
      // An toàn: `html` chỉ đến từ `renderTiptapDoc` (escape toàn bộ text/attr, allowlist node/mark/URL).
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
