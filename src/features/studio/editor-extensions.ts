/**
 * Bộ extension Tiptap cho trình soạn thảo Studio (P3-04) — chỉ client-safe,
 * không import DB/session.
 *
 * Mọi node/mark/attr ở đây bám đúng allowlist P2-03 (`src/lib/editor/schema.ts`):
 * - override `addAttributes` của Link/OrderedList/TableCell/TableHeader để
 *   không phát sinh attr thừa (`target`, `rel`, `type`, `colwidth`, `align`…);
 * - node tuỳ biến (image/callout/sidenote/embed/source) chỉ giữ attr đúng schema;
 * - dù vậy client vẫn luôn `sanitizeEditorDoc(editor.getJSON())` trước khi gửi
 *   autosave và server validate lại bằng `compileTiptapContent()`.
 */
import { Node, mergeAttributes, type Extensions } from "@tiptap/core";
import { Link } from "@tiptap/extension-link";
import { OrderedList } from "@tiptap/extension-list";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import StarterKit from "@tiptap/starter-kit";
import { parseEmbedUrl, safeHttpUrl, safeLinkHref } from "@/lib/editor/url";
import type { CalloutTone } from "@/lib/editor/types";
import { sanitizePastedHtml } from "./editor-model";

const CALLOUT_TONES: readonly CalloutTone[] = ["note", "tip", "warning", "source"];

function readSpan(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(parsed)) return 1;
  return Math.min(Math.max(Math.trunc(parsed), 1), 10);
}

function parsePositiveIntAttr(value: string | null): number | null {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 20_000 ? parsed : null;
}

function textOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/* -------------------------------------------------------------------------- */
/* Link: chỉ giữ href; URL phải qua `safeLinkHref` (http/https/mailto//…)     */
/* -------------------------------------------------------------------------- */

const SafeLink = Link.extend({
  addAttributes() {
    return {
      href: {
        default: null,
        parseHTML: (element: HTMLElement) => safeLinkHref(element.getAttribute("href")),
      },
    };
  },
}).configure({
  openOnClick: false,
  autolink: true,
  linkOnPaste: true,
  defaultProtocol: "https",
  isAllowedUri: (url: string) => safeLinkHref(url) !== null,
  shouldAutoLink: (url: string) => {
    const candidate = /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("/") ? url : `https://${url}`;
    return safeLinkHref(candidate) !== null;
  },
  HTMLAttributes: {
    target: "_blank",
    rel: "noopener noreferrer nofollow",
    class: null,
  },
});

/* -------------------------------------------------------------------------- */
/* OrderedList: chỉ giữ `start` (bỏ attr `type` ngoài allowlist)             */
/* -------------------------------------------------------------------------- */

const SafeOrderedList = OrderedList.extend({
  addAttributes() {
    return {
      start: {
        default: 1,
        parseHTML: (element: HTMLElement) => {
          const raw = Number.parseInt(element.getAttribute("start") ?? "", 10);
          return Number.isInteger(raw) && raw >= 1 && raw <= 999_999 ? raw : 1;
        },
      },
    };
  },
});

/* -------------------------------------------------------------------------- */
/* Table: tắt resize (bỏ colwidth), ô chỉ giữ colspan/rowspan 1..10           */
/* -------------------------------------------------------------------------- */

const SafeTableCell = TableCell.extend({
  addAttributes() {
    return {
      colspan: {
        default: 1,
        parseHTML: (element: HTMLElement) => readSpan(element.getAttribute("colspan")),
        renderHTML: (attributes: Record<string, unknown>) =>
          readSpan(attributes.colspan) > 1 ? { colspan: String(readSpan(attributes.colspan)) } : {},
      },
      rowspan: {
        default: 1,
        parseHTML: (element: HTMLElement) => readSpan(element.getAttribute("rowspan")),
        renderHTML: (attributes: Record<string, unknown>) =>
          readSpan(attributes.rowspan) > 1 ? { rowspan: String(readSpan(attributes.rowspan)) } : {},
      },
    };
  },
});

const SafeTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      colspan: {
        default: 1,
        parseHTML: (element: HTMLElement) => readSpan(element.getAttribute("colspan")),
        renderHTML: (attributes: Record<string, unknown>) =>
          readSpan(attributes.colspan) > 1 ? { colspan: String(readSpan(attributes.colspan)) } : {},
      },
      rowspan: {
        default: 1,
        parseHTML: (element: HTMLElement) => readSpan(element.getAttribute("rowspan")),
        renderHTML: (attributes: Record<string, unknown>) =>
          readSpan(attributes.rowspan) > 1 ? { rowspan: String(readSpan(attributes.rowspan)) } : {},
      },
    };
  },
});

/* -------------------------------------------------------------------------- */
/* Node tuỳ biến: ảnh, callout, sidenote, embed, source                       */
/* -------------------------------------------------------------------------- */

interface ImageAttrs {
  src: string | null;
  alt: string;
  width: number | null;
  height: number | null;
  decorative: boolean;
  caption: string | null;
  credit: string | null;
}

const StudioImage = Node.create({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return {
      src: { default: null },
      alt: { default: "" },
      width: { default: null },
      height: { default: null },
      decorative: { default: false },
      caption: { default: null },
      credit: { default: null },
    };
  },
  parseHTML() {
    return [
      {
        tag: "figure[data-image]",
        getAttrs: (element: HTMLElement) => {
          const src = safeHttpUrl(element.getAttribute("data-src"));
          if (!src) return false;
          return {
            src,
            alt: element.getAttribute("data-alt") ?? "",
            width: parsePositiveIntAttr(element.getAttribute("data-width")),
            height: parsePositiveIntAttr(element.getAttribute("data-height")),
            decorative: element.getAttribute("data-decorative") === "true",
            caption: textOrNull(element.getAttribute("data-caption")),
            credit: textOrNull(element.getAttribute("data-credit")),
          };
        },
      },
    ];
  },
  renderHTML({ node }) {
    const attrs = node.attrs as ImageAttrs;
    const src = safeHttpUrl(attrs.src);
    const imgAttrs: Record<string, string> = {
      src: src ?? "",
      alt: attrs.decorative ? "" : (attrs.alt ?? ""),
    };
    if (attrs.width) imgAttrs.width = String(attrs.width);
    if (attrs.height) imgAttrs.height = String(attrs.height);
    const figureAttrs: Record<string, string> = {
      class: "prose-figure studio-editor-figure",
      "data-image": "",
      "data-src": src ?? "",
      "data-alt": attrs.alt ?? "",
      "data-decorative": attrs.decorative ? "true" : "false",
    };
    if (attrs.width) figureAttrs["data-width"] = String(attrs.width);
    if (attrs.height) figureAttrs["data-height"] = String(attrs.height);
    if (attrs.caption) figureAttrs["data-caption"] = attrs.caption;
    if (attrs.credit) figureAttrs["data-credit"] = attrs.credit;

    const children: Array<unknown> = [["img", imgAttrs]];
    const caption = attrs.caption?.trim() ?? "";
    const credit = attrs.credit?.trim() ?? "";
    if (caption || credit) {
      const captionChildren: Array<unknown> = [];
      if (caption) captionChildren.push(caption);
      if (credit) captionChildren.push(["span", { class: "prose-credit" }, credit]);
      if (caption && credit) captionChildren.splice(1, 0, " ");
      children.push(["figcaption", {}, ...captionChildren]);
    }
    return ["figure", figureAttrs, ...children];
  },
});

const StudioCallout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return {
      tone: {
        default: "note",
        parseHTML: (element: HTMLElement) => {
          const tone = element.getAttribute("data-tone");
          return tone && (CALLOUT_TONES as readonly string[]).includes(tone) ? tone : "note";
        },
      },
      title: {
        default: null,
        parseHTML: (element: HTMLElement) => textOrNull(element.getAttribute("data-title")),
      },
    };
  },
  parseHTML() {
    return [{ tag: "aside.callout" }];
  },
  renderHTML({ node }) {
    const toneRaw = node.attrs.tone as unknown;
    const tone: CalloutTone =
      typeof toneRaw === "string" && (CALLOUT_TONES as readonly string[]).includes(toneRaw)
        ? (toneRaw as CalloutTone)
        : "note";
    const title = textOrNull(node.attrs.title);
    const attrs: Record<string, string> = {
      class: `callout callout--${tone} studio-editor-callout`,
      "data-tone": tone,
      role: "note",
    };
    if (title) attrs["data-title"] = title;
    return ["aside", attrs, 0];
  },
});

const StudioSidenote = Node.create({
  name: "sidenote",
  group: "block",
  content: "block+",
  defining: true,
  parseHTML() {
    return [{ tag: "aside.sidenote" }];
  },
  renderHTML() {
    return ["aside", { class: "sidenote studio-editor-sidenote" }, 0];
  },
});

const StudioEmbed = Node.create({
  name: "embed",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return {
      src: { default: null },
      title: { default: null },
    };
  },
  parseHTML() {
    return [
      {
        tag: "div[data-embed-src]",
        getAttrs: (element: HTMLElement) => {
          const info = parseEmbedUrl(element.getAttribute("data-embed-src"));
          if (!info) return false;
          return {
            src: info.src,
            title: textOrNull(element.getAttribute("data-title")),
          };
        },
      },
    ];
  },
  renderHTML({ node }) {
    const info = parseEmbedUrl(node.attrs.src);
    const src = info?.src ?? "";
    const title = textOrNull(node.attrs.title);
    const providerLabel = info?.provider === "vimeo" ? "Vimeo" : "YouTube";
    const label = `Video nhúng ${providerLabel}${title ? ` — ${title}` : ""}. Hiển thị trong bản xem trước.`;
    return [
      "div",
      mergeAttributes({
        class: "prose-embed studio-editor-embed",
        "data-embed-src": src,
        "data-title": title ?? "",
      }),
      ["span", { class: "studio-editor-embed__note" }, label],
    ];
  },
});

const StudioSource = Node.create({
  name: "source",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      href: { default: null },
      label: { default: "Nguồn" },
    };
  },
  parseHTML() {
    return [
      {
        tag: "sup.source-ref",
        getAttrs: (element: HTMLElement) => {
          const anchor = element.querySelector("a");
          const href = safeHttpUrl(anchor?.getAttribute("href"));
          if (!href) return false;
          const raw = (anchor?.textContent ?? "").replace(/^\[|\]$/g, "").trim();
          const label = (raw || "Nguồn").slice(0, 16);
          return { href, label };
        },
      },
    ];
  },
  renderHTML({ node }) {
    const href = safeHttpUrl(node.attrs.href);
    const rawLabel = typeof node.attrs.label === "string" ? node.attrs.label.trim() : "";
    const label = (rawLabel || "Nguồn").slice(0, 16);
    if (!href) return ["sup", { class: "source-ref" }, `[${label}]`];
    return [
      "sup",
      { class: "source-ref" },
      [
        "a",
        { href, target: "_blank", rel: "noopener noreferrer nofollow" },
        `[${label}]`,
      ],
    ];
  },
});

export const STUDIO_EDITOR_EXTENSIONS: Extensions = [
  StarterKit.configure({
    heading: { levels: [2, 3, 4] },
    link: false,
    underline: false,
    orderedList: false,
    codeBlock: { defaultLanguage: null, languageClassPrefix: "language-" },
  }),
  SafeLink,
  SafeOrderedList,
  Table.configure({ resizable: false, renderWrapper: false, allowTableNodeSelection: true }),
  TableRow,
  SafeTableCell,
  SafeTableHeader,
  StudioImage,
  StudioCallout,
  StudioSidenote,
  StudioEmbed,
  StudioSource,
];

/** Thuộc tính DOM + làm sạch HTML dán dùng chung cho `editorProps`. */
export const STUDIO_EDITOR_BASE_PROPS = {
  attributes: {
    class: "article-prose studio-editor-surface",
    "aria-label": "Vùng soạn thảo nội dung bài viết",
    role: "textbox",
    "aria-multiline": "true",
  },
  transformPastedHTML: (html: string) => sanitizePastedHtml(html),
} as const;

/** Phát hiện clipboard/kéo-thả có ảnh — ảnh chỉ được chèn từ thư viện media. */
export function clipboardHasImage(data: DataTransfer | null | undefined): boolean {
  if (!data) return false;
  const items = data.items;
  if (items && items.length > 0) {
    for (let index = 0; index < items.length; index += 1) {
      if (items[index]?.type?.startsWith("image/")) return true;
    }
  }
  const files = data.files;
  if (files && files.length > 0) {
    for (let index = 0; index < files.length; index += 1) {
      if (files[index]?.type?.startsWith("image/")) return true;
    }
  }
  return false;
}
