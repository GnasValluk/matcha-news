/**
 * Trích xuất nội dung thuần từ Tiptap JSON: plain text, TOC, thời gian đọc,
 * excerpt tự động và anchor heading ổn định (trùng với id trong HTML render).
 */
import { slugifyHeading } from "../search/normalize.ts";
import type { TiptapNode, TocEntry } from "./types.ts";

export const DEFAULT_WORDS_PER_MINUTE = 220;
export const DEFAULT_EXCERPT_LENGTH = 160;

const BLOCK_TYPES: ReadonlySet<string> = new Set([
  "doc",
  "paragraph",
  "heading",
  "bulletList",
  "orderedList",
  "listItem",
  "blockquote",
  "codeBlock",
  "table",
  "tableRow",
  "tableHeader",
  "tableCell",
  "callout",
  "sidenote",
]);

/** Nội dung chữ thô của một node (dùng cho codeBlock, heading). */
export function rawText(node: TiptapNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  if (node.type === "image" || node.type === "embed" || node.type === "source") return "";
  return (node.content ?? []).map(rawText).join("");
}

/** Văn bản thuần của cả bài (cho search_text, reading time, excerpt). */
export function extractPlainText(doc: TiptapNode): string {
  const parts: string[] = [];

  const walk = (node: TiptapNode): void => {
    switch (node.type) {
      case "text":
        parts.push(node.text ?? "");
        return;
      case "hardBreak":
        parts.push(" ");
        return;
      case "codeBlock":
        parts.push(` ${rawText(node)} `);
        return;
      case "image": {
        const caption = typeof node.attrs?.caption === "string" ? node.attrs.caption.trim() : "";
        if (caption) parts.push(` ${caption} `);
        return;
      }
      case "embed":
      case "source":
      case "horizontalRule":
        parts.push(" ");
        return;
      default: {
        const isBlock = BLOCK_TYPES.has(node.type);
        if (isBlock) parts.push("\n\n");
        for (const child of node.content ?? []) walk(child);
        if (isBlock) parts.push("\n\n");
      }
    }
  };

  walk(doc);

  return parts
    .join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/**
 * Thời gian đọc ước tính: đếm token chữ/số theo Unicode (tiếng Việt có dấu vẫn là
 * một từ), làm tròn lên, tối thiểu 1 phút cho bài có chữ; bài rỗng → 0.
 */
export function calculateReadingTime(
  text: string,
  wordsPerMinute: number = DEFAULT_WORDS_PER_MINUTE,
): { minutes: number; words: number } {
  const speed = wordsPerMinute > 0 ? wordsPerMinute : DEFAULT_WORDS_PER_MINUTE;
  const words = text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  if (words === 0) return { minutes: 0, words: 0 };
  return { minutes: Math.max(1, Math.ceil(words / speed)), words };
}

/** Excerpt tự động: gộp khoảng trắng, cắt ở ranh giới từ, thêm dấu ba chấm. */
export function buildExcerpt(text: string, maxLength: number = DEFAULT_EXCERPT_LENGTH): string {
  const limit = Math.max(20, Math.floor(maxLength));
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length <= limit) return collapsed;

  const slice = collapsed.slice(0, limit - 1);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > limit * 0.6 ? slice.slice(0, lastSpace) : slice;
  const base = cut.replace(/[\s,.;:!?-]+$/g, "");
  return `${base || slice.trimEnd()}…`;
}

export interface HeadingIdState {
  counts: Map<string, number>;
  fallbackId: number;
}

export function createHeadingIdState(): HeadingIdState {
  return { counts: new Map<string, number>(), fallbackId: 1 };
}

/** Sinh id anchor duy nhất cho heading; fallback `muc-N` nếu tiêu đề không còn chữ ASCII. */
export function nextHeadingId(text: string, state: HeadingIdState): string {
  const base = slugifyHeading(text) || `muc-${state.fallbackId++}`;
  const count = (state.counts.get(base) ?? 0) + 1;
  state.counts.set(base, count);
  return count === 1 ? base : `${base}-${count}`;
}

/** Trích TOC từ heading H2–H4 (cùng thuật toán id với render.ts). */
export function extractToc(doc: TiptapNode): TocEntry[] {
  const toc: TocEntry[] = [];
  const state = createHeadingIdState();

  const walk = (node: TiptapNode): void => {
    if (node.type === "heading") {
      const level = node.attrs?.level;
      const text = rawText(node).replace(/\s+/g, " ").trim();
      if ((level === 2 || level === 3 || level === 4) && text) {
        toc.push({ id: nextHeadingId(text, state), text, level });
      }
      return;
    }
    for (const child of node.content ?? []) walk(child);
  };

  walk(doc);
  return toc;
}
