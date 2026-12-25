/**
 * Mô hình + bố cục thuần cho ảnh OG động (P2-11, docs/02-DESIGN-SYSTEM.md §9.5).
 *
 * - 1200×630, lề 48px; tiêu đề Fraunces tối đa 4 dòng (3 dòng khi có dek),
 *   tự co cỡ chữ theo độ dài + ngắt dòng theo từ (không cắt dấu tiếng Việt).
 * - Nhãn category/stamp nhỏ, tác giả + ngày, wordmark + watermark ở góc.
 * - `content_version` bài viết (hoặc hash nội dung category/author) nằm trong
 *   URL để cache immutable; route kiểm tra lại trước khi trả ảnh.
 */
import { ARTICLE_TYPE_LABELS } from "@/features/article/model";
import type { ArticleType } from "@/features/article/types";
import { ILLUSTRATION_SECTION_KITS } from "@/lib/illustrations";
import { MASCOT_ASSETS } from "@/lib/mascot";
import { formatDateShort, parseDateOrNull } from "@/lib/date";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import type {
  OgArticleSubject,
  OgAuthorSubject,
  OgCategorySubject,
  OgImageModel,
  OgKind,
  OgRouteKind,
  OgTitleFitOptions,
  OgTitleLayout,
} from "./types";
import { OG_ROUTE_KINDS } from "./types";

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
export const OG_MARGIN = 48;
export const OG_MAX_BYTES = 300 * 1024;
export const OG_RENDER_TIMEOUT_MS = 8000;
export const OG_CACHE_IMMUTABLE = "public, max-age=31536000, immutable";
export const OG_CACHE_SHORT = "public, max-age=300";

export const OG_STAMP = "Ủ CHẬM";
export const OG_EDITORIAL_BYLINE = "Tòa soạn Matcha @ News";

export const OG_TITLE_SIZES = [70, 62, 54, 47, 42] as const;
export const OG_TITLE_LINE_HEIGHT = 1.12;
export const OG_TITLE_MAX_LINES = 4;
export const OG_TITLE_WITH_DEK_MAX_LINES = 3;
export const OG_TITLE_MAX_WIDTH = 1056;

export const OG_DEK_FONT_SIZE = 25;
export const OG_DEK_LINE_HEIGHT = 1.45;
export const OG_DEK_MAX_LINES = 2;
export const OG_DEK_MAX_WIDTH = 1008;

export const OG_VERSION_PATTERN = /^[0-9a-z]{1,24}$/;

export function isOgRouteKind(value: string): value is OgRouteKind {
  return Object.prototype.hasOwnProperty.call(OG_ROUTE_KINDS, value);
}

export function isOgKind(value: string): value is OgKind {
  return value === "article" || value === "category" || value === "author";
}

/** Chuẩn hoá text người dùng: NFC (giữ nguyên dấu tiếng Việt), gộp khoảng trắng, bỏ ký tự điều khiển. */
export function normalizeOgText(raw: string | null | undefined): string {
  if (typeof raw !== "string") return "";
  return raw
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Hash FNV-1a 32-bit ổn định cho URL immutable của category/author. */
export function ogContentVersion(...parts: readonly (string | null | undefined)[]): string {
  const input = parts.map((part) => part ?? "").join("\u001f");
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function parseOgVersion(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase();
  return OG_VERSION_PATTERN.test(value) ? value : null;
}

export function ogArticleVersion(subject: Pick<OgArticleSubject, "contentVersion">): string {
  const version = Number.isFinite(subject.contentVersion)
    ? Math.max(1, Math.floor(subject.contentVersion))
    : 1;
  return String(version);
}

export function ogCategoryVersion(subject: OgCategorySubject): string {
  return ogContentVersion("category", subject.slug, subject.name, subject.description);
}

export function ogAuthorVersion(subject: OgAuthorSubject): string {
  return ogContentVersion(
    "author",
    subject.slug,
    subject.displayName,
    subject.bio,
    subject.expertise.join("|"),
  );
}

const graphemeSegmenter =
  typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("vi", { granularity: "grapheme" })
    : null;

/** Tách theo grapheme để không bao giờ cắt đôi dấu tiếng Việt khi ngắt/ellipsis. */
export function splitOgGraphemes(text: string): string[] {
  if (!text) return [];
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(text), (entry) => entry.segment);
  }
  return Array.from(text);
}

function charWidthFactor(char: string): number {
  if (/\s/u.test(char)) return 0.3;
  if ("ilIjtfr.,:;'|!`".includes(char)) return 0.34;
  if ("mwMW".includes(char)) return 0.86;
  if (/[0-9]/.test(char)) return 0.6;
  if (char !== char.toLowerCase()) return 0.66;
  return 0.56;
}

/**
 * Ước lượng bề rộng chữ Fraunces SemiBold (đơn vị px) — cố ý rộng tay hơn
 * metric thật để tiêu đề không bao giờ tràn khung khi Satori render.
 */
export function estimateOgTextWidth(text: string, fontSize: number): number {
  let width = 0;
  for (const grapheme of splitOgGraphemes(text)) {
    const char = Array.from(grapheme)[0] ?? "";
    width += charWidthFactor(char) * fontSize;
  }
  return width;
}

function breakOversizedWord(word: string, fontSize: number, maxWidth: number): string[] {
  const pieces: string[] = [];
  let current = "";
  for (const grapheme of splitOgGraphemes(word)) {
    const candidate = current + grapheme;
    if (current && estimateOgTextWidth(candidate, fontSize) > maxWidth) {
      pieces.push(current);
      current = grapheme;
    } else {
      current = candidate;
    }
  }
  if (current) pieces.push(current);
  return pieces;
}

/** Ngắt tiêu đề theo từ (chỉ cắt giữa từ khi một từ dài hơn cả dòng). */
export function wrapOgText(
  rawText: string,
  fontSize: number,
  maxWidth = OG_TITLE_MAX_WIDTH,
): string[] {
  const text = normalizeOgText(rawText);
  if (!text) return [];
  const lines: string[] = [];
  let current = "";

  for (const word of text.split(" ")) {
    const pieces =
      estimateOgTextWidth(word, fontSize) > maxWidth
        ? breakOversizedWord(word, fontSize, maxWidth)
        : [word];
    for (const piece of pieces) {
      const candidate = current ? `${current} ${piece}` : piece;
      if (!current || estimateOgTextWidth(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = piece;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function truncateLineWithEllipsis(
  line: string,
  fontSize: number,
  maxWidth: number,
): string {
  let value = line.trimEnd();
  const ellipsis = "…";
  while (value.length > 0 && estimateOgTextWidth(`${value}${ellipsis}`, fontSize) > maxWidth) {
    const lastSpace = value.lastIndexOf(" ");
    if (lastSpace > 0) {
      value = value.slice(0, lastSpace).trimEnd();
    } else {
      const graphemes = splitOgGraphemes(value);
      graphemes.pop();
      value = graphemes.join("").trimEnd();
    }
  }
  return `${value}${ellipsis}`;
}

export interface OgWrappedBlock {
  fontSize: number;
  lineHeight: number;
  lines: string[];
  truncated: boolean;
}

function fitBlock(
  rawText: string,
  options: {
    sizes: readonly number[];
    lineHeight: number;
    maxWidth: number;
    maxLines: number;
  },
): OgWrappedBlock {
  const text = normalizeOgText(rawText);
  const fallbackSize = options.sizes[options.sizes.length - 1] ?? OG_TITLE_SIZES[3];
  if (!text) {
    return { fontSize: fallbackSize, lineHeight: options.lineHeight, lines: [], truncated: false };
  }

  for (const fontSize of options.sizes) {
    const wrapped = wrapOgText(text, fontSize, options.maxWidth);
    if (wrapped.length <= options.maxLines) {
      return {
        fontSize,
        lineHeight: options.lineHeight,
        lines: wrapped,
        truncated: false,
      };
    }
  }

  const smallest = options.sizes[options.sizes.length - 1] ?? fallbackSize;
  const wrapped = wrapOgText(text, smallest, options.maxWidth);
  const lines = wrapped.slice(0, options.maxLines);
  const lastIndex = lines.length - 1;
  if (lastIndex >= 0) {
    lines[lastIndex] = truncateLineWithEllipsis(
      lines[lastIndex] ?? "",
      smallest,
      options.maxWidth,
    );
  }
  return {
    fontSize: smallest,
    lineHeight: options.lineHeight,
    lines,
    truncated: wrapped.length > options.maxLines,
  };
}

/** Chọn cỡ chữ lớn nhất trong thang sao cho tiêu đề vừa tối đa `maxLines` dòng. */
export function fitOgTitle(rawTitle: string, options: OgTitleFitOptions = {}): OgTitleLayout {
  const fitted = fitBlock(rawTitle || SITE_NAME, {
    sizes: OG_TITLE_SIZES,
    lineHeight: OG_TITLE_LINE_HEIGHT,
    maxWidth: options.maxWidth ?? OG_TITLE_MAX_WIDTH,
    maxLines: options.maxLines ?? OG_TITLE_MAX_LINES,
  });
  return {
    fontSize: fitted.fontSize,
    lineHeight: fitted.lineHeight,
    lines: fitted.lines,
    truncated: fitted.truncated,
  };
}

/** Dek/bio tối đa 2 dòng, cỡ cố định 25px; quá dài thì ellipsis ở cuối dòng 2. */
export function fitOgDek(rawDek: string, options: OgTitleFitOptions = {}): OgWrappedBlock {
  return fitBlock(rawDek, {
    sizes: [OG_DEK_FONT_SIZE],
    lineHeight: OG_DEK_LINE_HEIGHT,
    maxWidth: options.maxWidth ?? OG_DEK_MAX_WIDTH,
    maxLines: options.maxLines ?? OG_DEK_MAX_LINES,
  });
}

function watermarkForSection(slug: string): string {
  return (
    ILLUSTRATION_SECTION_KITS.find((kit) => kit.slug === slug)?.spot ??
    MASCOT_ASSETS.face512
  );
}

function articleTypeLabel(articleType: string): string {
  return ARTICLE_TYPE_LABELS[articleType as ArticleType] ?? "Bài viết";
}

function formatPublishedDate(input: string | null | undefined): string | undefined {
  if (!input) return undefined;
  const parsed = parseDateOrNull(input);
  if (!parsed) return undefined;
  try {
    return formatDateShort(parsed);
  } catch {
    return undefined;
  }
}

export function buildOgArticleModel(subject: OgArticleSubject): OgImageModel {
  const categoryName = normalizeOgText(subject.categoryName) || "Bài viết";
  const title = normalizeOgText(subject.title) || SITE_NAME;
  const author = normalizeOgText(subject.authorName) || OG_EDITORIAL_BYLINE;
  const dateText = formatPublishedDate(subject.publishedAt);
  return {
    kind: "article",
    slug: subject.slug,
    kicker: `${categoryName} · ${articleTypeLabel(subject.articleType)}`,
    title,
    byline: author,
    ...(dateText ? { dateText } : {}),
    stamp: OG_STAMP,
    watermarkSrc: watermarkForSection(subject.categorySlug),
  };
}

export function buildOgCategoryModel(subject: OgCategorySubject): OgImageModel {
  const title = normalizeOgText(subject.name) || SITE_NAME;
  const dek = normalizeOgText(subject.description) || SITE_TAGLINE;
  return {
    kind: "category",
    slug: subject.slug,
    kicker: "Chuyên mục",
    title,
    dek,
    byline: OG_EDITORIAL_BYLINE,
    stamp: OG_STAMP,
    watermarkSrc: watermarkForSection(subject.slug),
  };
}

export function buildOgAuthorModel(subject: OgAuthorSubject): OgImageModel {
  const title = normalizeOgText(subject.displayName) || "Ban biên tập";
  const dek = normalizeOgText(subject.bio) || SITE_TAGLINE;
  return {
    kind: "author",
    slug: subject.slug,
    kicker: "Tác giả",
    title,
    dek,
    byline: OG_EDITORIAL_BYLINE,
    stamp: OG_STAMP,
    watermarkSrc: MASCOT_ASSETS.face512,
  };
}

export function buildOgModel(kind: "article", subject: OgArticleSubject): OgImageModel;
export function buildOgModel(kind: "category", subject: OgCategorySubject): OgImageModel;
export function buildOgModel(kind: "author", subject: OgAuthorSubject): OgImageModel;
export function buildOgModel(
  kind: OgKind,
  subject: OgArticleSubject | OgCategorySubject | OgAuthorSubject,
): OgImageModel;
export function buildOgModel(
  kind: OgKind,
  subject: OgArticleSubject | OgCategorySubject | OgAuthorSubject,
): OgImageModel {
  if (kind === "article") return buildOgArticleModel(subject as OgArticleSubject);
  if (kind === "category") return buildOgCategoryModel(subject as OgCategorySubject);
  return buildOgAuthorModel(subject as OgAuthorSubject);
}

export function getOgSubjectVersion(
  kind: "article",
  subject: OgArticleSubject,
): string;
export function getOgSubjectVersion(
  kind: "category",
  subject: OgCategorySubject,
): string;
export function getOgSubjectVersion(kind: "author", subject: OgAuthorSubject): string;
export function getOgSubjectVersion(
  kind: OgKind,
  subject: OgArticleSubject | OgCategorySubject | OgAuthorSubject,
): string;
export function getOgSubjectVersion(
  kind: OgKind,
  subject: OgArticleSubject | OgCategorySubject | OgAuthorSubject,
): string {
  if (kind === "article") return ogArticleVersion(subject as OgArticleSubject);
  if (kind === "category") return ogCategoryVersion(subject as OgCategorySubject);
  return ogAuthorVersion(subject as OgAuthorSubject);
}
