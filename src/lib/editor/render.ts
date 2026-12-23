/**
 * Renderer Tiptap JSON → HTML an toàn bằng allowlist, không dùng chuỗi HTML thô
 * từ input. Mọi text/attr đều escape; node/mark/URL ngoài allowlist bị bỏ qua
 * (lớp phòng thủ thứ hai sau validateTiptapDoc).
 *
 * Lưu ý kiến trúc: thay cho `generateHTML` + `sanitize-html`, renderer tự dựng
 * HTML từ cây node đã allowlist — không thêm dependency, không có đường nào để
 * HTML lạ đi vào output. Khi làm editor (P3-04) có thể bọc thêm sanitizer nếu cần.
 */
import { CALLOUT_TONES, MAX_TIPTAP_DEPTH } from "./schema.ts";
import { createHeadingIdState, nextHeadingId, rawText, type HeadingIdState } from "./extract.ts";
import type { CalloutTone, TiptapNode, TocEntry } from "./types.ts";
import { parseEmbedUrl, safeHttpUrl, safeLinkHref } from "./url.ts";

export interface RenderOptions {
  /** Nếu truyền, URL ảnh tuyệt đối phải thuộc các host này (media library/site). */
  allowedImageHosts?: readonly string[];
}

export interface RenderResult {
  html: string;
  toc: TocEntry[];
}

interface RenderState extends HeadingIdState {
  toc: TocEntry[];
}

const MARK_PRIORITY: Readonly<Record<string, number>> = {
  code: 0,
  bold: 1,
  italic: 2,
  strike: 3,
  link: 4,
};
const CODE_LANGUAGE_PATTERN = /^[a-z0-9+#-]{1,24}$/i;

/** Escape cho cả text node lẫn giá trị attribute (đặt trong dấu nháy kép). */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function positiveInt(value: unknown, max: number): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max
    ? value
    : null;
}

function renderText(node: TiptapNode): string {
  let html = escapeHtml(node.text ?? "");
  const marks = [...(node.marks ?? [])].sort(
    (a, b) => (MARK_PRIORITY[a.type] ?? 99) - (MARK_PRIORITY[b.type] ?? 99),
  );

  for (const mark of marks) {
    switch (mark.type) {
      case "bold":
        html = `<strong>${html}</strong>`;
        break;
      case "italic":
        html = `<em>${html}</em>`;
        break;
      case "strike":
        html = `<s>${html}</s>`;
        break;
      case "code":
        html = `<code>${html}</code>`;
        break;
      case "link": {
        const href = safeLinkHref(mark.attrs?.href);
        if (!href) break;
        const external = /^https?:\/\//i.test(href);
        html = external
          ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${html}</a>`
          : `<a href="${escapeHtml(href)}">${html}</a>`;
        break;
      }
      default:
        break;
    }
  }
  return html;
}

function renderImage(node: TiptapNode, options: RenderOptions): string {
  const attrs = node.attrs ?? {};
  const src = safeHttpUrl(attrs.src, { allowedHosts: options.allowedImageHosts });
  if (!src) return "";

  const decorative = attrs.decorative === true;
  const alt = typeof attrs.alt === "string" ? attrs.alt : "";
  if (!decorative && alt.trim() === "") return "";

  const width = positiveInt(attrs.width, 20_000);
  const height = positiveInt(attrs.height, 20_000);
  let img = `<img src="${escapeHtml(src)}" alt="${escapeHtml(decorative ? "" : alt)}" loading="lazy" decoding="async"`;
  if (width) img += ` width="${width}"`;
  if (height) img += ` height="${height}"`;
  img += " />";

  const caption = typeof attrs.caption === "string" ? attrs.caption.trim() : "";
  const credit = typeof attrs.credit === "string" ? attrs.credit.trim() : "";
  let figcaption = "";
  if (caption || credit) {
    const creditHtml = credit ? `<span class="prose-credit">${escapeHtml(credit)}</span>` : "";
    figcaption = `<figcaption>${escapeHtml(caption)}${caption && credit ? " " : ""}${creditHtml}</figcaption>`;
  }
  return `<figure class="prose-figure">${img}${figcaption}</figure>`;
}

function renderEmbed(node: TiptapNode): string {
  const attrs = node.attrs ?? {};
  const info = parseEmbedUrl(attrs.src);
  if (!info) return "";
  const rawTitle = typeof attrs.title === "string" ? attrs.title.trim() : "";
  const title = rawTitle || "Video minh hoạ";
  return `<div class="prose-embed"><iframe src="${escapeHtml(info.src)}" title="${escapeHtml(title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`;
}

function renderSource(node: TiptapNode): string {
  const attrs = node.attrs ?? {};
  const href = safeHttpUrl(attrs.href);
  if (!href) return "";
  const rawLabel = typeof attrs.label === "string" ? attrs.label.trim() : "";
  const label = rawLabel || "Nguồn";
  return `<sup class="source-ref"><a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer nofollow">[${escapeHtml(label)}]</a></sup>`;
}

function renderNode(
  node: TiptapNode,
  state: RenderState,
  options: RenderOptions,
  depth: number,
): string {
  if (depth > MAX_TIPTAP_DEPTH) return "";

  const renderChildren = (): string =>
    (node.content ?? []).map((child) => renderNode(child, state, options, depth + 1)).join("");

  switch (node.type) {
    case "text":
      return renderText(node);
    case "paragraph":
      return `<p>${renderChildren()}</p>`;
    case "heading": {
      const level = node.attrs?.level;
      if (level !== 2 && level !== 3 && level !== 4) {
        return `<p>${renderChildren()}</p>`;
      }
      const text = rawText(node).replace(/\s+/g, " ").trim();
      if (!text) return `<h${level}>${renderChildren()}</h${level}>`;
      const id = nextHeadingId(text, state);
      state.toc.push({ id, text, level });
      return `<h${level} id="${escapeHtml(id)}">${renderChildren()}</h${level}>`;
    }
    case "bulletList":
      return `<ul>${renderChildren()}</ul>`;
    case "orderedList": {
      const start = positiveInt(node.attrs?.start, 999_999);
      const startAttr = start && start !== 1 ? ` start="${start}"` : "";
      return `<ol${startAttr}>${renderChildren()}</ol>`;
    }
    case "listItem":
      return `<li>${renderChildren()}</li>`;
    case "blockquote":
      return `<blockquote>${renderChildren()}</blockquote>`;
    case "codeBlock": {
      const language = node.attrs?.language;
      const lang =
        typeof language === "string" && CODE_LANGUAGE_PATTERN.test(language) ? language : "";
      const classAttr = lang ? ` class="language-${lang}"` : "";
      return `<pre><code${classAttr}>${escapeHtml(rawText(node))}</code></pre>`;
    }
    case "horizontalRule":
      return "<hr />";
    case "hardBreak":
      return "<br />";
    case "image":
      return renderImage(node, options);
    case "table":
      return `<div class="prose-table"><table>${renderChildren()}</table></div>`;
    case "tableRow":
      return `<tr>${renderChildren()}</tr>`;
    case "tableHeader":
    case "tableCell": {
      const tag = node.type === "tableHeader" ? "th" : "td";
      const colspan = positiveInt(node.attrs?.colspan, 10);
      const rowspan = positiveInt(node.attrs?.rowspan, 10);
      let attrs = node.type === "tableHeader" ? ' scope="col"' : "";
      if (colspan && colspan > 1) attrs += ` colspan="${colspan}"`;
      if (rowspan && rowspan > 1) attrs += ` rowspan="${rowspan}"`;
      return `<${tag}${attrs}>${renderChildren()}</${tag}>`;
    }
    case "callout": {
      const rawTone = node.attrs?.tone;
      const tone: CalloutTone =
        typeof rawTone === "string" && (CALLOUT_TONES as readonly string[]).includes(rawTone)
          ? (rawTone as CalloutTone)
          : "note";
      const rawTitle = node.attrs?.title;
      const title = typeof rawTitle === "string" ? rawTitle.trim() : "";
      const titleHtml = title ? `<p class="callout__title">${escapeHtml(title)}</p>` : "";
      return `<aside class="callout callout--${tone}" role="note">${titleHtml}${renderChildren()}</aside>`;
    }
    case "sidenote":
      return `<aside class="sidenote">${renderChildren()}</aside>`;
    case "embed":
      return renderEmbed(node);
    case "source":
      return renderSource(node);
    default:
      // Node ngoài allowlist: bỏ cả cây con (không render text bên trong).
      return "";
  }
}

/** Render một Tiptap doc đã được validate (hoặc gọi trực tiếp — vẫn an toàn). */
export function renderTiptapDoc(doc: TiptapNode, options: RenderOptions = {}): RenderResult {
  if (doc.type !== "doc") return { html: "", toc: [] };
  const state: RenderState = { ...createHeadingIdState(), toc: [] };
  const html = (doc.content ?? []).map((child) => renderNode(child, state, options, 1)).join("");
  return { html, toc: state.toc };
}
