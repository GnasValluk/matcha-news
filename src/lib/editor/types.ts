/**
 * Kiểu dữ liệu Tiptap JSON dùng ở tầng server (validate → render → extract).
 * Cấu trúc tương thích với Tiptap/ProseMirror; chỉ các node/mark trong allowlist
 * mới được chấp nhận (xem schema.ts).
 */

export type TiptapMark = {
  type: string;
  attrs?: Record<string, unknown>;
};

export type TiptapNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  marks?: TiptapMark[];
  text?: string;
};

export type TiptapDoc = TiptapNode & { type: "doc" };

export type TocEntry = {
  id: string;
  text: string;
  level: number;
};

export type CalloutTone = "note" | "tip" | "warning" | "source";

export type CompiledContent = {
  doc: TiptapDoc;
  html: string;
  toc: TocEntry[];
  contentText: string;
  autoExcerpt: string;
  searchText: string;
  readingMinutes: number;
  wordCount: number;
};
