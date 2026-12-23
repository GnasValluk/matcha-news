/**
 * Validate Tiptap JSON ở biên server: hình dạng (Zod) + allowlist node/mark/attr.
 * Chặn payload quá sâu/quá lớn và mọi node/mark/URL ngoài allowlist.
 */
import { z } from "zod";
import type { CalloutTone, TiptapDoc, TiptapMark, TiptapNode } from "./types.ts";
import { parseEmbedUrl, safeHttpUrl, safeLinkHref } from "./url.ts";

export const MAX_TIPTAP_DEPTH = 32;
export const MAX_TIPTAP_NODES = 10_000;
export const MAX_TIPTAP_TEXT_LENGTH = 200_000;
const MAX_CHILDREN_PER_NODE = 1_000;
const MAX_URL_OR_TITLE_LENGTH = 2_048;

export const ALLOWED_NODE_TYPES = [
  "doc",
  "paragraph",
  "heading",
  "text",
  "bulletList",
  "orderedList",
  "listItem",
  "blockquote",
  "codeBlock",
  "horizontalRule",
  "hardBreak",
  "image",
  "table",
  "tableRow",
  "tableHeader",
  "tableCell",
  "callout",
  "sidenote",
  "embed",
  "source",
] as const;

export const ALLOWED_MARK_TYPES = ["bold", "italic", "strike", "code", "link"] as const;

export const CALLOUT_TONES: readonly CalloutTone[] = ["note", "tip", "warning", "source"];

const ALLOWED_NODE_SET: ReadonlySet<string> = new Set(ALLOWED_NODE_TYPES);
const ALLOWED_MARK_SET: ReadonlySet<string> = new Set(ALLOWED_MARK_TYPES);
const CALLOUT_TONE_SET: ReadonlySet<string> = new Set(CALLOUT_TONES);
const CODE_LANGUAGE_PATTERN = /^[a-z0-9+#-]{1,24}$/i;

/** Danh sách attr được phép trên từng node; mọi key khác bị từ chối. */
const ALLOWED_NODE_ATTRS: Readonly<Record<string, readonly string[]>> = {
  doc: [],
  paragraph: [],
  heading: ["level"],
  text: [],
  bulletList: [],
  orderedList: ["start"],
  listItem: [],
  blockquote: [],
  codeBlock: ["language"],
  horizontalRule: [],
  hardBreak: [],
  image: ["src", "alt", "width", "height", "decorative", "caption", "credit"],
  table: [],
  tableRow: [],
  tableHeader: ["colspan", "rowspan"],
  tableCell: ["colspan", "rowspan"],
  callout: ["tone", "title"],
  sidenote: [],
  embed: ["src", "title"],
  source: ["href", "label"],
};

const ALLOWED_MARK_ATTRS: Readonly<Record<string, readonly string[]>> = {
  bold: [],
  italic: [],
  strike: [],
  code: [],
  link: ["href"],
};

const markSchema: z.ZodType<TiptapMark> = z
  .object({
    type: z.string().min(1).max(64),
    attrs: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const nodeSchema: z.ZodType<TiptapNode> = z.lazy(() =>
  z
    .object({
      type: z.string().min(1).max(64),
      attrs: z.record(z.string(), z.unknown()).optional(),
      content: z.array(nodeSchema).max(MAX_CHILDREN_PER_NODE).optional(),
      marks: z.array(markSchema).max(16).optional(),
      text: z.string().optional(),
    })
    .strict(),
);

export interface ValidateOptions {
  /** Nếu truyền, URL ảnh tuyệt đối phải thuộc các host này (media library/site). */
  allowedImageHosts?: readonly string[];
}

export type ValidationResult = { ok: true; doc: TiptapDoc } | { ok: false; issues: string[] };

function isPositiveInt(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max;
}

/** Kiểm tra giới hạn độ sâu/số node/tổng chữ trước khi Zod đệ quy (tránh stack overflow). */
function inspectLimits(input: unknown): string[] {
  const issues: string[] = [];
  const seen = new WeakSet<object>();
  const stack: Array<{ value: unknown; depth: number }> = [{ value: input, depth: 0 }];
  let nodeCount = 0;
  let textLength = 0;

  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) break;
    const { value, depth } = current;
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    if (seen.has(value)) continue;
    seen.add(value);

    nodeCount += 1;
    if (nodeCount > MAX_TIPTAP_NODES) {
      issues.push(`Document exceeds ${MAX_TIPTAP_NODES} nodes`);
      break;
    }
    if (depth > MAX_TIPTAP_DEPTH) {
      issues.push(`Document exceeds max depth of ${MAX_TIPTAP_DEPTH}`);
      break;
    }

    const record = value as Record<string, unknown>;
    if (typeof record.text === "string") {
      textLength += record.text.length;
      if (textLength > MAX_TIPTAP_TEXT_LENGTH) {
        issues.push(`Document exceeds ${MAX_TIPTAP_TEXT_LENGTH} characters of text`);
        break;
      }
    }
    if (Array.isArray(record.content)) {
      for (const child of record.content) {
        stack.push({ value: child, depth: depth + 1 });
      }
    }
  }
  return issues;
}

function validateMarks(node: TiptapNode, path: string, issues: string[]): void {
  for (const [index, mark] of (node.marks ?? []).entries()) {
    const markPath = `${path}.marks[${index}]`;
    if (!ALLOWED_MARK_SET.has(mark.type)) {
      issues.push(`${markPath}: unsupported mark "${mark.type}"`);
      continue;
    }
    const allowedAttrs = ALLOWED_MARK_ATTRS[mark.type] ?? [];
    const unexpected = Object.keys(mark.attrs ?? {}).filter((key) => !allowedAttrs.includes(key));
    if (unexpected.length > 0) {
      issues.push(
        `${markPath}: unsupported attributes ${unexpected.join(", ")} on mark "${mark.type}"`,
      );
    }
    if (mark.type === "link") {
      if (!safeLinkHref(mark.attrs?.href)) {
        issues.push(`${markPath}: link href must be http(s), mailto or a root-relative path`);
      }
    }
  }
}

function validateAttrs(
  node: TiptapNode,
  path: string,
  options: ValidateOptions,
  issues: string[],
): void {
  const attrs = node.attrs ?? {};
  const allowedAttrs = ALLOWED_NODE_ATTRS[node.type] ?? [];
  const unexpected = Object.keys(attrs).filter((key) => !allowedAttrs.includes(key));
  if (unexpected.length > 0) {
    issues.push(`${path}: unsupported attributes ${unexpected.join(", ")} on "${node.type}"`);
  }

  switch (node.type) {
    case "heading": {
      const level = attrs.level;
      if (level !== 2 && level !== 3 && level !== 4) {
        issues.push(`${path}: heading level must be 2, 3 or 4`);
      }
      break;
    }
    case "orderedList": {
      if (attrs.start !== undefined && !isPositiveInt(attrs.start, 999_999)) {
        issues.push(`${path}: orderedList start must be a positive integer`);
      }
      break;
    }
    case "codeBlock": {
      if (
        attrs.language !== undefined &&
        attrs.language !== null &&
        (typeof attrs.language !== "string" ||
          !CODE_LANGUAGE_PATTERN.test(attrs.language) ||
          attrs.language.length > 24)
      ) {
        issues.push(`${path}: codeBlock language is invalid`);
      }
      break;
    }
    case "image": {
      if (!safeHttpUrl(attrs.src, { allowedHosts: options.allowedImageHosts })) {
        issues.push(`${path}: image src must be an allowed http(s) URL or root-relative path`);
      }
      const alt = attrs.alt;
      if (alt !== undefined && typeof alt !== "string") {
        issues.push(`${path}: image alt must be a string`);
      }
      if (attrs.decorative !== undefined && typeof attrs.decorative !== "boolean") {
        issues.push(`${path}: image decorative must be a boolean`);
      }
      const decorative = attrs.decorative === true;
      if (!decorative && (typeof alt !== "string" || alt.trim() === "")) {
        issues.push(`${path}: image alt is required unless decorative is true`);
      }
      if (attrs.width !== undefined && !isPositiveInt(attrs.width, 20_000)) {
        issues.push(`${path}: image width must be a positive integer`);
      }
      if (attrs.height !== undefined && !isPositiveInt(attrs.height, 20_000)) {
        issues.push(`${path}: image height must be a positive integer`);
      }
      for (const key of ["caption", "credit"] as const) {
        const value = attrs[key];
        if (value !== undefined && (typeof value !== "string" || value.length > 500)) {
          issues.push(`${path}: image ${key} must be a string up to 500 characters`);
        }
      }
      break;
    }
    case "embed": {
      if (!parseEmbedUrl(attrs.src)) {
        issues.push(`${path}: embed src must be a YouTube privacy-enhanced or Vimeo player URL`);
      }
      if (
        attrs.title !== undefined &&
        (typeof attrs.title !== "string" || attrs.title.length > 160)
      ) {
        issues.push(`${path}: embed title must be a string up to 160 characters`);
      }
      break;
    }
    case "callout": {
      if (
        attrs.tone !== undefined &&
        (typeof attrs.tone !== "string" || !CALLOUT_TONE_SET.has(attrs.tone))
      ) {
        issues.push(`${path}: callout tone must be one of ${CALLOUT_TONES.join(", ")}`);
      }
      if (
        attrs.title !== undefined &&
        (typeof attrs.title !== "string" || attrs.title.length > 160)
      ) {
        issues.push(`${path}: callout title must be a string up to 160 characters`);
      }
      break;
    }
    case "source": {
      if (!safeHttpUrl(attrs.href)) {
        issues.push(`${path}: source href must be an http(s) URL`);
      }
      if (typeof attrs.label !== "string" || attrs.label.trim() === "" || attrs.label.length > 16) {
        issues.push(`${path}: source label must be a non-empty string up to 16 characters`);
      }
      break;
    }
    case "tableCell":
    case "tableHeader": {
      for (const key of ["colspan", "rowspan"] as const) {
        if (attrs[key] !== undefined && !isPositiveInt(attrs[key], 10)) {
          issues.push(`${path}: table ${key} must be an integer between 1 and 10`);
        }
      }
      break;
    }
    case "text": {
      if (typeof node.text !== "string") {
        issues.push(`${path}: text node requires a text string`);
      }
      if (node.content && node.content.length > 0) {
        issues.push(`${path}: text node cannot have child nodes`);
      }
      break;
    }
    default:
      break;
  }
}

function validateNode(
  node: TiptapNode,
  path: string,
  options: ValidateOptions,
  issues: string[],
): void {
  if (!ALLOWED_NODE_SET.has(node.type)) {
    issues.push(`${path}: unsupported node "${node.type}"`);
    return;
  }
  validateMarks(node, path, issues);
  validateAttrs(node, path, options, issues);

  // Giới hạn kích thước chuỗi URL/title để tránh payload phình to.
  if (node.attrs) {
    for (const [key, value] of Object.entries(node.attrs)) {
      if (
        (key === "src" || key === "href") &&
        typeof value === "string" &&
        value.length > MAX_URL_OR_TITLE_LENGTH
      ) {
        issues.push(`${path}: attrs.${key} is too long`);
      }
    }
  }

  (node.content ?? []).forEach((child, index) => {
    validateNode(child, `${path}.content[${index}]`, options, issues);
  });
}

/**
 * Validate đầu vào chưa tin cậy. Trả danh sách lỗi thân thiện thay vì ném,
 * để route/Server Action quyết định cách phản hồi.
 */
export function validateTiptapDoc(input: unknown, options: ValidateOptions = {}): ValidationResult {
  const limitIssues = inspectLimits(input);
  if (limitIssues.length > 0) return { ok: false, issues: limitIssues };

  const parsed = nodeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map(
        (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`,
      ),
    };
  }

  const issues: string[] = [];
  if (parsed.data.type !== "doc") {
    issues.push('(root): root node must be "doc"');
  }
  validateNode(parsed.data, "doc", options, issues);

  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, doc: parsed.data as TiptapDoc };
}

export class TiptapValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Invalid Tiptap document: ${issues.join("; ")}`);
    this.name = "TiptapValidationError";
    this.issues = issues;
  }
}
