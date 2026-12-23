/**
 * Bộ dựng Tiptap JSON nhỏ cho nội dung mẫu (P2-02).
 * Chỉ sinh node/mark nằm trong allowlist của `src/lib/editor/schema.ts`;
 * nội dung thật vẫn đi qua validate + renderer P2-03 khi seed.
 */
import type { CalloutTone, TiptapDoc, TiptapMark, TiptapNode } from "../../lib/editor/types.ts";

export type InlineInput = string | TiptapNode;

function textNode(text: string, marks?: TiptapMark[]): TiptapNode {
  return marks && marks.length > 0 ? { type: "text", text, marks } : { type: "text", text };
}

export function bold(text: string): TiptapNode {
  return textNode(text, [{ type: "bold" }]);
}

export function italic(text: string): TiptapNode {
  return textNode(text, [{ type: "italic" }]);
}

export function inlineCode(text: string): TiptapNode {
  return textNode(text, [{ type: "code" }]);
}

export function internalLink(text: string, href: string): TiptapNode {
  return textNode(text, [{ type: "link", attrs: { href } }]);
}

export function hardBreak(): TiptapNode {
  return { type: "hardBreak" };
}

function toInline(node: InlineInput): TiptapNode {
  return typeof node === "string" ? textNode(node) : node;
}

export function paragraph(...children: InlineInput[]): TiptapNode {
  return { type: "paragraph", content: children.map(toInline) };
}

export function heading(level: 2 | 3 | 4, text: string): TiptapNode {
  return { type: "heading", attrs: { level }, content: [textNode(text)] };
}

export function h2(text: string): TiptapNode {
  return heading(2, text);
}

export function h3(text: string): TiptapNode {
  return heading(3, text);
}

export function listItem(...children: InlineInput[]): TiptapNode {
  return { type: "listItem", content: [paragraph(...children)] };
}

export function bulletList(...items: readonly InlineInput[][]): TiptapNode {
  return { type: "bulletList", content: items.map((item) => listItem(...item)) };
}

export function orderedList(...items: readonly InlineInput[][]): TiptapNode {
  return { type: "orderedList", content: items.map((item) => listItem(...item)) };
}

export function blockquote(...children: TiptapNode[]): TiptapNode {
  return { type: "blockquote", content: children };
}

export function callout(tone: CalloutTone, title: string, ...blocks: TiptapNode[]): TiptapNode {
  return { type: "callout", attrs: { tone, title }, content: blocks };
}

export function sidenote(...blocks: TiptapNode[]): TiptapNode {
  return { type: "sidenote", content: blocks };
}

export function horizontalRule(): TiptapNode {
  return { type: "horizontalRule" };
}

export interface FigureInput {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: string;
  credit?: string;
  decorative?: boolean;
}

export function figureImage(input: FigureInput): TiptapNode {
  const attrs: Record<string, unknown> = {
    src: input.src,
    alt: input.alt,
    width: input.width,
    height: input.height,
  };
  if (input.caption) attrs.caption = input.caption;
  if (input.credit) attrs.credit = input.credit;
  if (input.decorative) attrs.decorative = true;
  return { type: "image", attrs };
}

export function tableData(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): TiptapNode {
  const headerRow: TiptapNode = {
    type: "tableRow",
    content: headers.map((cell) => ({
      type: "tableHeader",
      content: [paragraph(cell)],
    })),
  };
  const bodyRows: TiptapNode[] = rows.map((row) => ({
    type: "tableRow",
    content: row.map((cell) => ({ type: "tableCell", content: [paragraph(cell)] })),
  }));
  return { type: "table", content: [headerRow, ...bodyRows] };
}

export function doc(...content: TiptapNode[]): TiptapDoc {
  return { type: "doc", content };
}
