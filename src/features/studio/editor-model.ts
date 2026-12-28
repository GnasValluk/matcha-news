/**
 * Mô hình thuần cho trình soạn thảo Studio (P3-04).
 *
 * - `sanitizeEditorDoc`: chuẩn hoá JSON Tiptap từ editor về đúng allowlist
 *   P2-03 (bỏ attr lạ như `colwidth`/`align`/`type`, bỏ mark/node ngoài
 *   allowlist, kiểm URL, cắt giới hạn) trước khi gửi Server Action. Server vẫn
 *   validate lại bằng `compileTiptapContent` — đây chỉ là lớp làm sạch biên.
 * - `sanitizePastedHtml`: làm sạch HTML dán từ ngoài (không cần DOM) để
 *   ProseMirror chỉ nhận thẻ/attr allowlist; mọi ảnh dán bị bỏ (ảnh chỉ chèn
 *   từ thư viện media).
 * - Hằng đường dẫn/phiên bản, hàm dựng href sửa/xem trước.
 *
 * Không import DB/Drizzle/session hay DOM để dùng được ở client lẫn unit test.
 */
import type { CalloutTone, TiptapDoc, TiptapMark, TiptapNode } from "@/lib/editor/types";
import { parseEmbedUrl, safeHttpUrl, safeLinkHref, type EmbedInfo } from "@/lib/editor/url";
import { STUDIO_POSTS_PATH, STUDIO_PREVIEW_PATH_SUFFIX } from "./types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE_LANGUAGE_PATTERN = /^[a-z0-9+#-]{1,24}$/i;
const SOURCE_LABEL_MAX = 16;
const CALLOUT_TITLE_MAX = 160;
const EMBED_TITLE_MAX = 160;
const IMAGE_CAPTION_MAX = 500;
const CALLOUT_TONES: readonly CalloutTone[] = ["note", "tip", "warning", "source"];

const ROOT_BLOCK_TYPES: ReadonlySet<string> = new Set([
  "paragraph",
  "heading",
  "bulletList",
  "orderedList",
  "blockquote",
  "codeBlock",
  "horizontalRule",
  "image",
  "table",
  "callout",
  "sidenote",
  "embed",
]);

const INLINE_TYPES: ReadonlySet<string> = new Set(["text", "hardBreak", "source"]);

const MARK_PRIORITY: Readonly<Record<string, number>> = {
  code: 0,
  bold: 1,
  italic: 2,
  strike: 3,
  link: 4,
};

type RawRecord = Record<string, unknown>;

function asRecord(value: unknown): RawRecord | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as RawRecord)
    : null;
}

function positiveInt(value: unknown, max: number): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max
    ? value
    : null;
}

function boundedText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const limited = trimmed.length > max ? trimmed.slice(0, max).trimEnd() : trimmed;
  return limited || undefined;
}

function normalizeSpan(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const span = Math.min(Math.trunc(value), 10);
  return span > 1 ? span : undefined;
}

export function isStudioPostId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function buildStudioPostEditHref(postId: string): string {
  return `${STUDIO_POSTS_PATH}/${postId}`;
}

export function buildStudioPostPreviewHref(postId: string): string {
  return `${STUDIO_POSTS_PATH}/${postId}${STUDIO_PREVIEW_PATH_SUFFIX}`;
}

const EMBED_ID_PATTERN = /^[A-Za-z0-9_-]{6,32}$/;
const VIMEO_ID_PATTERN = /^[0-9]{6,12}$/;

/**
 * Chuẩn hoá URL người dùng dán vào hộp thoại nhúng: chấp nhận cả URL xem
 * thường (YouTube watch/youtu.be/shorts, Vimeo) và đổi về URL player
 * privacy-enhanced đúng allowlist; URL lạ trả `null`.
 */
export function normalizeEmbedInput(raw: unknown): EmbedInfo | null {
  const direct = parseEmbedUrl(raw);
  if (direct) return direct;
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > 2048 || /[\u0000-\u001f\u007f\s]/.test(value)) return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.username || url.password || url.port) return null;
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const host = url.hostname.toLowerCase();
  const canonical = (path: string) => parseEmbedUrl(`https://${path}`);

  if (host === "youtu.be") {
    const id = /^\/([A-Za-z0-9_-]+)\/?$/.exec(url.pathname)?.[1];
    return id && EMBED_ID_PATTERN.test(id) ? canonical(`www.youtube-nocookie.com/embed/${id}`) : null;
  }
  if (host === "youtube.com" || host === "www.youtube.com" || host === "m.youtube.com") {
    let id: string | null | undefined = null;
    if (url.pathname === "/watch") {
      id = url.searchParams.get("v");
    } else {
      id =
        /^\/shorts\/([A-Za-z0-9_-]+)\/?$/.exec(url.pathname)?.[1] ??
        /^\/embed\/([A-Za-z0-9_-]+)\/?$/.exec(url.pathname)?.[1];
    }
    return id && EMBED_ID_PATTERN.test(id) ? canonical(`www.youtube-nocookie.com/embed/${id}`) : null;
  }
  if (host === "vimeo.com" || host === "www.vimeo.com") {
    const id = /^\/([0-9]+)\/?$/.exec(url.pathname)?.[1];
    return id && VIMEO_ID_PATTERN.test(id) ? canonical(`player.vimeo.com/video/${id}`) : null;
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* Làm sạch JSON Tiptap về allowlist P2-03                                    */
/* -------------------------------------------------------------------------- */

function sanitizeMarks(raw: unknown): TiptapMark[] {
  if (!Array.isArray(raw)) return [];
  const out: TiptapMark[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    const record = asRecord(entry);
    if (!record || typeof record.type !== "string") continue;
    const type = record.type;
    if (seen.has(type)) continue;
    if (type === "link") {
      const attrs = asRecord(record.attrs);
      const href = safeLinkHref(attrs?.href);
      if (!href) continue;
      out.push({ type: "link", attrs: { href } });
      seen.add(type);
    } else if (type === "bold" || type === "italic" || type === "strike" || type === "code") {
      out.push({ type });
      seen.add(type);
    }
  }
  out.sort((a, b) => (MARK_PRIORITY[a.type] ?? 99) - (MARK_PRIORITY[b.type] ?? 99));
  return out;
}

function sanitizeInlineChildren(raw: unknown, inCodeBlock: boolean): TiptapNode[] {
  if (!Array.isArray(raw)) return [];
  const out: TiptapNode[] = [];
  for (const entry of raw) {
    const record = asRecord(entry);
    if (!record) continue;
    if (record.type === "text") {
      if (typeof record.text !== "string" || record.text.length === 0) continue;
      if (inCodeBlock) {
        out.push({ type: "text", text: record.text });
        continue;
      }
      const marks = sanitizeMarks(record.marks);
      out.push(
        marks.length > 0
          ? { type: "text", text: record.text, marks }
          : { type: "text", text: record.text },
      );
      continue;
    }
    if (inCodeBlock) continue;
    if (record.type === "hardBreak") {
      out.push({ type: "hardBreak" });
      continue;
    }
    if (record.type === "source") {
      const source = sanitizeSource(record);
      if (source) out.push(source);
    }
  }
  return out;
}

function sanitizeChildren(raw: unknown, parent: string): TiptapNode[] {
  if (!Array.isArray(raw)) return [];
  const out: TiptapNode[] = [];
  for (const entry of raw) {
    const record = asRecord(entry);
    if (!record || typeof record.type !== "string") continue;
    switch (parent) {
      case "doc":
      case "listItem":
      case "blockquote":
      case "callout":
      case "sidenote":
      case "tableCell":
      case "tableHeader": {
        if (!ROOT_BLOCK_TYPES.has(record.type)) break;
        const child = sanitizeBlock(record);
        if (child) out.push(child);
        break;
      }
      case "paragraph":
      case "heading": {
        if (!INLINE_TYPES.has(record.type)) break;
        for (const child of sanitizeInlineChildren([record], false)) out.push(child);
        break;
      }
      case "codeBlock": {
        for (const child of sanitizeInlineChildren([record], true)) out.push(child);
        break;
      }
      case "bulletList":
      case "orderedList": {
        if (record.type !== "listItem") break;
        const content = sanitizeChildren(record.content, "listItem");
        out.push({ type: "listItem", content: ensureBlocks(content) });
        break;
      }
      case "table": {
        if (record.type !== "tableRow") break;
        const cells = sanitizeTableRow(record);
        if (cells) out.push(cells);
        break;
      }
      case "tableRow": {
        if (record.type !== "tableCell" && record.type !== "tableHeader") break;
        const attrs = asRecord(record.attrs);
        const cellAttrs: Record<string, number> = {};
        const colspan = normalizeSpan(attrs?.colspan);
        const rowspan = normalizeSpan(attrs?.rowspan);
        if (colspan) cellAttrs.colspan = colspan;
        if (rowspan) cellAttrs.rowspan = rowspan;
        const content = ensureBlocks(sanitizeChildren(record.content, "tableCell"));
        out.push({
          type: record.type,
          ...(Object.keys(cellAttrs).length > 0 ? { attrs: cellAttrs } : {}),
          content,
        });
        break;
      }
      default:
        break;
    }
  }
  return out;
}

function ensureBlocks(children: TiptapNode[]): TiptapNode[] {
  return children.length > 0 ? children : [{ type: "paragraph" }];
}

function sanitizeTableRow(record: RawRecord): TiptapNode | null {
  const cells: TiptapNode[] = [];
  if (Array.isArray(record.content)) {
    for (const entry of record.content) {
      const cell = asRecord(entry);
      if (!cell || (cell.type !== "tableCell" && cell.type !== "tableHeader")) continue;
      const attrs = asRecord(cell.attrs);
      const cellAttrs: Record<string, number> = {};
      const colspan = normalizeSpan(attrs?.colspan);
      const rowspan = normalizeSpan(attrs?.rowspan);
      if (colspan) cellAttrs.colspan = colspan;
      if (rowspan) cellAttrs.rowspan = rowspan;
      cells.push({
        type: cell.type,
        ...(Object.keys(cellAttrs).length > 0 ? { attrs: cellAttrs } : {}),
        content: ensureBlocks(sanitizeChildren(cell.content, "tableCell")),
      });
    }
  }
  if (cells.length === 0) return null;
  return { type: "tableRow", content: cells };
}

function sanitizeImage(record: RawRecord): TiptapNode | null {
  const attrs = asRecord(record.attrs);
  if (!attrs) return null;
  const src = safeHttpUrl(attrs.src);
  if (!src) return null;
  const decorative = attrs.decorative === true;
  const altRaw = typeof attrs.alt === "string" ? attrs.alt : "";
  const alt = altRaw.trim();
  if (!decorative && alt === "") return null;
  const width = positiveInt(attrs.width, 20_000);
  const height = positiveInt(attrs.height, 20_000);
  const caption = typeof attrs.caption === "string" ? boundedText(attrs.caption, IMAGE_CAPTION_MAX) : undefined;
  const credit = typeof attrs.credit === "string" ? boundedText(attrs.credit, IMAGE_CAPTION_MAX) : undefined;
  const cleanAttrs: Record<string, unknown> = { src, alt: decorative ? "" : altRaw };
  if (decorative) cleanAttrs.decorative = true;
  if (width) cleanAttrs.width = width;
  if (height) cleanAttrs.height = height;
  if (caption) cleanAttrs.caption = caption;
  if (credit) cleanAttrs.credit = credit;
  return { type: "image", attrs: cleanAttrs };
}

function sanitizeCallout(record: RawRecord): TiptapNode {
  const attrs = asRecord(record.attrs);
  const rawTone = attrs?.tone;
  const tone: CalloutTone =
    typeof rawTone === "string" && (CALLOUT_TONES as readonly string[]).includes(rawTone)
      ? (rawTone as CalloutTone)
      : "note";
  const title = boundedText(attrs?.title, CALLOUT_TITLE_MAX);
  const cleanAttrs: Record<string, unknown> = {};
  if (tone !== "note") cleanAttrs.tone = tone;
  if (title) cleanAttrs.title = title;
  return {
    type: "callout",
    ...(Object.keys(cleanAttrs).length > 0 ? { attrs: cleanAttrs } : {}),
    content: ensureBlocks(sanitizeChildren(record.content, "callout")),
  };
}

function sanitizeEmbed(record: RawRecord): TiptapNode | null {
  const attrs = asRecord(record.attrs);
  const info = parseEmbedUrl(attrs?.src);
  if (!info) return null;
  const title = boundedText(attrs?.title, EMBED_TITLE_MAX);
  return {
    type: "embed",
    attrs: { src: info.src, ...(title ? { title } : {}) },
  };
}

function sanitizeSource(record: RawRecord): TiptapNode | null {
  const attrs = asRecord(record.attrs);
  const href = safeHttpUrl(attrs?.href);
  if (!href) return null;
  const rawLabel = typeof attrs?.label === "string" ? attrs.label.trim() : "";
  const label = (rawLabel || "Nguồn").slice(0, SOURCE_LABEL_MAX).trim() || "Nguồn";
  return { type: "source", attrs: { href, label } };
}

function sanitizeBlock(record: RawRecord): TiptapNode | null {
  const type = record.type;
  switch (type) {
    case "paragraph": {
      const content = sanitizeChildren(record.content, "paragraph");
      return content.length > 0 ? { type: "paragraph", content } : { type: "paragraph" };
    }
    case "heading": {
      const attrs = asRecord(record.attrs);
      const level = attrs?.level === 3 || attrs?.level === 4 ? attrs.level : 2;
      const content = sanitizeChildren(record.content, "heading");
      return {
        type: "heading",
        attrs: { level },
        ...(content.length > 0 ? { content } : {}),
      };
    }
    case "bulletList": {
      const content = sanitizeChildren(record.content, "bulletList");
      return content.length > 0 ? { type: "bulletList", content } : null;
    }
    case "orderedList": {
      const content = sanitizeChildren(record.content, "orderedList");
      if (content.length === 0) return null;
      const start = positiveInt(asRecord(record.attrs)?.start, 999_999);
      return start && start > 1
        ? { type: "orderedList", attrs: { start }, content }
        : { type: "orderedList", content };
    }
    case "listItem": {
      const content = sanitizeChildren(record.content, "listItem");
      return { type: "listItem", content: ensureBlocks(content) };
    }
    case "blockquote": {
      const content = sanitizeChildren(record.content, "blockquote");
      return { type: "blockquote", content: ensureBlocks(content) };
    }
    case "codeBlock": {
      const rawLanguage = asRecord(record.attrs)?.language;
      const language =
        typeof rawLanguage === "string" && CODE_LANGUAGE_PATTERN.test(rawLanguage)
          ? rawLanguage.toLowerCase()
          : undefined;
      const content = sanitizeChildren(record.content, "codeBlock");
      return {
        type: "codeBlock",
        ...(language ? { attrs: { language } } : {}),
        ...(content.length > 0 ? { content } : {}),
      };
    }
    case "horizontalRule":
      return { type: "horizontalRule" };
    case "image":
      return sanitizeImage(record);
    case "table": {
      const rows = sanitizeChildren(record.content, "table");
      return rows.length > 0 ? { type: "table", content: rows } : null;
    }
    case "callout":
      return sanitizeCallout(record);
    case "sidenote": {
      const content = sanitizeChildren(record.content, "sidenote");
      return { type: "sidenote", content: ensureBlocks(content) };
    }
    case "embed":
      return sanitizeEmbed(record);
    default:
      return null;
  }
}

/**
 * Chuẩn hoá đầu vào bất kỳ thành Tiptap doc thuộc allowlist P2-03.
 * Input rác → doc rỗng; node/mark/attr lạ bị loại bỏ thay vì làm hỏng autosave.
 */
export function sanitizeEditorDoc(input: unknown): TiptapDoc {
  const record = asRecord(input);
  if (!record || record.type !== "doc") return { type: "doc", content: [] };
  return { type: "doc", content: sanitizeChildren(record.content, "doc") };
}

/** Doc khởi tạo cho editor: ProseMirror cần ít nhất một khối để đặt con trỏ. */
export function createEditorInitialDoc(input: unknown): TiptapDoc {
  const doc = sanitizeEditorDoc(input);
  const content = doc.content ?? [];
  return content.length > 0 ? doc : { type: "doc", content: [{ type: "paragraph" }] };
}

/* -------------------------------------------------------------------------- */
/* Làm sạch HTML dán từ ngoài                                                 */
/* -------------------------------------------------------------------------- */

const PASTE_ALLOWED_TAGS: Readonly<Record<string, string>> = {
  p: "p",
  br: "br",
  hr: "hr",
  h1: "h2",
  h2: "h2",
  h3: "h3",
  h4: "h4",
  h5: "h4",
  h6: "h4",
  strong: "strong",
  b: "strong",
  em: "em",
  i: "em",
  s: "s",
  strike: "s",
  del: "s",
  code: "code",
  pre: "pre",
  a: "a",
  ul: "ul",
  ol: "ol",
  li: "li",
  blockquote: "blockquote",
  table: "table",
  thead: "thead",
  tbody: "tbody",
  tfoot: "tfoot",
  tr: "tr",
  th: "th",
  td: "td",
  sup: "sup",
};

const PASTE_VOID_TAGS: ReadonlySet<string> = new Set(["br", "hr"]);
const PASTE_DANGEROUS_BLOCKS =
  /<(script|style|iframe|object|embed|form|svg|math|template|noscript|head|title|textarea|select|button)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const PASTE_DANGEROUS_SINGLE = /<\/?(?:script|style|iframe|object|embed|form|svg|math|template|noscript|head|title|textarea|select|button|link|meta|base)\b[^>]*>/gi;
const PASTE_TAG_TOKEN = /<(?:[a-zA-Z]|\/)[^>]*>|[^<]+|</g;
const PASTE_ATTR_TOKEN =
  /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

function decodeBasicEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&#([0-9]+);?/g, (_match, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

function escapePasteAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function parsePasteAttributes(tag: string): Array<{ name: string; value: string }> {
  const attrs: Array<{ name: string; value: string }> = [];
  PASTE_ATTR_TOKEN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PASTE_ATTR_TOKEN.exec(tag)) !== null) {
    const name = match[1]?.toLowerCase();
    if (!name) continue;
    const raw = match[2] ?? match[3] ?? match[4] ?? "";
    attrs.push({ name, value: decodeBasicEntities(raw) });
  }
  return attrs;
}

function buildPasteAttributes(tag: string, attrs: Array<{ name: string; value: string }>): string {
  switch (tag) {
    case "a": {
      const href = attrs.find((attr) => attr.name === "href")?.value;
      const safe = safeLinkHref(href);
      return safe ? ` href="${escapePasteAttr(safe)}"` : "";
    }
    case "ol": {
      const rawStart = attrs.find((attr) => attr.name === "start")?.value;
      const start = rawStart !== undefined && /^\d{1,6}$/.test(rawStart.trim()) ? Number(rawStart) : 0;
      return start > 1 ? ` start="${start}"` : "";
    }
    case "td":
    case "th": {
      let out = "";
      for (const key of ["colspan", "rowspan"] as const) {
        const raw = attrs.find((attr) => attr.name === key)?.value;
        if (!raw || !/^\d{1,2}$/.test(raw.trim())) continue;
        const value = Number(raw);
        if (value >= 2 && value <= 10) out += ` ${key}="${value}"`;
      }
      return out;
    }
    case "code": {
      const rawClass = attrs.find((attr) => attr.name === "class")?.value ?? "";
      const match = /(?:^|\s)language-([a-z0-9+#-]{1,24})(?:\s|$)/i.exec(rawClass);
      return match ? ` class="language-${match[1]!.toLowerCase()}"` : "";
    }
    default:
      return "";
  }
}

/**
 * Lọc HTML dán (hoặc HTML từ clipboard) về thẻ/attr allowlist P2-03.
 * Bỏ hẳn script/style/iframe/form/svg… cùng nội dung; bỏ mọi `<img>` (ảnh chỉ
 * chèn từ thư viện media); attr `on*`, `style`, `class` lạ và URL nguy hiểm bị loại.
 */
export function sanitizePastedHtml(html: string): string {
  if (typeof html !== "string" || !html.trim()) return "";
  let working = html;
  // Lặp vài vòng để xử lý thẻ lồng/ghép kiểu `<scr<script>ipt>`.
  for (let pass = 0; pass < 4; pass += 1) {
    const before = working;
    working = working
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(PASTE_DANGEROUS_BLOCKS, "")
      .replace(PASTE_DANGEROUS_SINGLE, "");
    if (working === before) break;
  }

  const output: string[] = [];
  const tokens = working.match(PASTE_TAG_TOKEN) ?? [];
  for (const token of tokens) {
    if (!token.startsWith("<")) {
      output.push(token);
      continue;
    }
    if (token === "<") {
      output.push("&lt;");
      continue;
    }
    if (token.startsWith("<!")) continue;
    const closing = token.startsWith("</");
    const nameMatch = /^<\/?([a-zA-Z][a-zA-Z0-9-]*)/.exec(token);
    if (!nameMatch) continue;
    const rawTag = nameMatch[1]!.toLowerCase();
    const tag = PASTE_ALLOWED_TAGS[rawTag];
    if (!tag) continue;
    if (closing) {
      if (!PASTE_VOID_TAGS.has(tag)) output.push(`</${tag}>`);
      continue;
    }
    if (tag === "br" || tag === "hr") {
      output.push(`<${tag}>`);
      continue;
    }
    const selfClosing = /\/\s*>$/.test(token);
    const attrSource = token.slice(nameMatch[0].length, selfClosing ? -2 : -1);
    const attrs = parsePasteAttributes(attrSource);
    output.push(`<${tag}${buildPasteAttributes(tag, attrs)}>`);
    if (selfClosing) output.push(`</${tag}>`);
  }
  return output.join("").trim();
}
