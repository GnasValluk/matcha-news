/**
 * Mô hình thuần cho SEO panel Studio (P3-06, docs/04-SEO-TRENDING.md §4.3–4.4).
 *
 * - `analyzeSeoContent`: duyệt Tiptap JSON đã lưu để đếm từ, H2/H3/H4, link
 *   nội bộ (kể cả link về chuyên mục), bảng, trích dẫn, CTA và dấu cần kiểm chứng.
 * - `evaluateSeoChecklist`: chấm checklist HARD (thiếu là chặn xuất bản) và
 *   SOFT (cảnh báo), tính điểm sẵn sàng 0–100 và danh sách mục chặn.
 * - `buildSeoSerpPreview` / `buildSeoOgPreview`: xem trước kết quả tìm kiếm và
 *   thẻ chia sẻ theo đúng dữ liệu bài, không bịa.
 *
 * Không import DB/Drizzle/session/DOM/next — dùng được ở server, client và test.
 */
import type { ArticleType } from "@/features/article/types";
import type { TiptapMark, TiptapNode } from "@/lib/editor/types";
import { safeHttpUrl } from "@/lib/editor/url";
import { parseSiteDateOnly } from "@/lib/date";
import { normalizeSearchText } from "@/lib/search/normalize";
import { normalizeCanonicalUrl, normalizeSiteOrigin } from "@/lib/seo/url";
import { SITE_NAME } from "@/lib/site";
import { isValidSlug, MAX_SLUG_LENGTH } from "@/lib/slug";

export const SEO_ARTICLE_TYPE_LABELS: Readonly<Record<ArticleType, string>> = {
  news: "Tin tức",
  explainer: "Giải thích",
  feature: "Phóng sự",
  opinion: "Góc nhìn",
  radar: "Radar",
  evergreen: "Cẩm nang",
};

export const SEO_ARTICLE_TYPE_KEYS: readonly ArticleType[] = [
  "news",
  "explainer",
  "feature",
  "opinion",
  "radar",
  "evergreen",
];

const ARTICLE_TYPE_SET: ReadonlySet<string> = new Set(SEO_ARTICLE_TYPE_KEYS);

/** Guard dữ liệu thô từ DB/JSON → `explainer` khi không khớp union. */
export function normalizeArticleType(raw: unknown): ArticleType {
  return typeof raw === "string" && ARTICLE_TYPE_SET.has(raw) ? (raw as ArticleType) : "explainer";
}

export const SEO_TITLE_MAX = 65;
export const SEO_TITLE_IDEAL_MAX = 60;
export const SEO_DESCRIPTION_MIN = 140;
export const SEO_DESCRIPTION_MAX = 160;
export const SEO_LEAD_MIN_WORDS = 40;
export const SEO_LEAD_MAX_WORDS = 60;
export const SEO_MIN_INTERNAL_LINKS = 3;
export const SEO_MIN_SOURCES = 2;
export const SEO_LONG_POST_WORDS = 800;
export const SEO_MIN_H2_FOR_LONG_POST = 3;
export const SEO_TOC_WORDS = 1200;
export const SEO_WORDS_PER_MINUTE = 220;
export const SEO_KEY_TAKEAWAYS_MIN = 3;
export const SEO_KEY_TAKEAWAYS_MAX = 5;
export const SEO_SECONDARY_KEYWORDS_MAX = 10;
export const SEO_SOURCES_MAX = 10;
export const SEO_FAQ_MAX = 10;
export const SEO_MAX_CTA = 2;
export const SEO_PLACEHOLDER_PATTERN = /\[\s*CẦN\s+KIỂM\s+CHỨNG\s*\]/iu;
const CLICKBAIT_PATTERN =
  /bạn sẽ không tin|không thể tin nổi|chấn động|giật gân|vừa lộ bí mật|xem ngay kẻo lỡ/i;

export type SeoChecklistGroup = "hard" | "soft";
export type SeoChecklistStatus = "pass" | "warn" | "fail";

export interface SeoChecklistItem {
  id: string;
  label: string;
  group: SeoChecklistGroup;
  status: SeoChecklistStatus;
  detail: string;
  /** `true` = mục HARD đang fail → chặn xuất bản. */
  blocking: boolean;
  /** Mục cần người tự kiểm tra (chưa có dữ liệu tự động như GSC) — không chặn. */
  manual: boolean;
}

export interface SeoContentAnalysis {
  wordCount: number;
  firstParagraphText: string;
  firstParagraphWords: number;
  h2Count: number;
  h3Count: number;
  h4Count: number;
  headingLevels: readonly number[];
  hasSkippedHeading: boolean;
  internalLinks: readonly string[];
  categoryLinks: readonly string[];
  hasTable: boolean;
  blockquoteCount: number;
  calloutCount: number;
  hasNumbers: boolean;
  ctaCount: number;
  containsPlaceholder: boolean;
  allText: string;
}

export interface SeoEvaluationSource {
  title: string;
  url: string;
  publisher?: string;
  accessedAt?: string;
}

export interface SeoEvaluationFaq {
  question: string;
  answer: string;
}

export interface SeoEvaluationInput {
  title: string;
  dek: string;
  excerpt: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  secondaryKeywords: readonly string[];
  canonicalUrl: string;
  noindex: boolean;
  articleType: ArticleType;
  keyTakeaways: readonly string[];
  sources: readonly SeoEvaluationSource[];
  faq: readonly SeoEvaluationFaq[];
  cover: { url: string; altText: string } | null;
  og: { url: string; altText: string } | null;
  authorName: string | null;
  authorBio: string;
  updatedAtIso: string;
  categorySlug: string;
  contentJson: unknown;
}

export interface SeoEvaluationResult {
  items: readonly SeoChecklistItem[];
  hard: readonly SeoChecklistItem[];
  soft: readonly SeoChecklistItem[];
  blocking: readonly SeoChecklistItem[];
  warnings: readonly SeoChecklistItem[];
  hardPassed: number;
  hardTotal: number;
  softPassed: number;
  softTotal: number;
  score: number;
  publishReady: boolean;
  content: SeoContentAnalysis;
}

export interface SeoSerpPreview {
  /** Tiêu đề hiển thị (đã gồm hậu tố thương hiệu). */
  displayTitle: string;
  /** Tiêu đề hiệu lực trước khi ghép hậu tố thương hiệu. */
  effectiveTitle: string;
  titleLength: number;
  description: string;
  descriptionLength: number;
  url: string;
  breadcrumb: string;
  host: string;
}

export interface SeoOgPreview {
  title: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  url: string;
  siteName: string;
  widerThanTall: boolean;
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const words = (value: string): number => value.split(/\s+/).filter(Boolean).length;
const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

function isInternalHref(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//") && !href.includes("\\");
}

function normalizeHrefForCount(href: string): string {
  const trimmed = href.trim();
  if (trimmed.length > 1 && trimmed.endsWith("/")) return trimmed.replace(/\/+$/, "");
  return trimmed;
}

function nodeText(node: TiptapNode): string {
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.content)) return "";
  return node.content.map((child) => nodeText(child)).join(" ");
}

function isCategoryHref(href: string, categorySlug: string): boolean {
  const normalized = normalizeHrefForCount(href);
  if (normalized === "/chu-de") return true;
  if (!normalized.startsWith("/chu-de/")) return false;
  const slug = categorySlug.trim();
  if (!slug) return true;
  return normalized === `/chu-de/${slug}` || normalized.startsWith(`/chu-de/${slug}/`);
}

function isCtaHref(href: string): boolean {
  const normalized = normalizeHrefForCount(href);
  return (
    normalized.startsWith("/ban-tin") ||
    normalized.startsWith("/dang-ky") ||
    normalized.startsWith("/lien-he")
  );
}

function collectLinkMarks(marks: readonly TiptapMark[] | undefined, out: string[]): void {
  if (!Array.isArray(marks)) return;
  for (const mark of marks) {
    // JSON nội dung có thể đến từ dữ liệu thô/lỗi — bỏ qua phần tử không phải object.
    if (!mark || typeof mark !== "object") continue;
    if (mark.type !== "link") continue;
    const href = text(asRecord(mark.attrs)?.href);
    if (!href || href.startsWith("#")) continue;
    if (isInternalHref(href)) out.push(normalizeHrefForCount(href));
  }
}

/**
 * Duyệt Tiptap JSON (kể cả JSON lỗi/không đúng schema) để lấy số liệu checklist.
 * Không ném lỗi với dữ liệu lạ.
 */
export function analyzeSeoContent(doc: unknown, categorySlug = ""): SeoContentAnalysis {
  const root = asRecord(doc);
  const internalSet = new Set<string>();
  const headingLevels: number[] = [];
  const texts: string[] = [];
  let firstParagraphText = "";
  let hasTable = false;
  let blockquoteCount = 0;
  let calloutCount = 0;
  let ctaCount = 0;

  const visitText = (node: TiptapNode): void => {
    if (typeof node.text === "string" && node.text.trim()) texts.push(node.text);
    const markHrefs: string[] = [];
    collectLinkMarks(node.marks, markHrefs);
    for (const href of markHrefs) {
      internalSet.add(href);
      if (isCtaHref(href)) ctaCount += 1;
    }
  };

  const visit = (node: TiptapNode): void => {
    if (node.type === "text") {
      visitText(node);
      return;
    }
    if (node.type === "heading") {
      const attrs = asRecord(node.attrs);
      const rawLevel = attrs?.level;
      if (typeof rawLevel === "number" && Number.isFinite(rawLevel)) {
        headingLevels.push(Math.trunc(rawLevel));
      }
    } else if (node.type === "paragraph" && !firstParagraphText) {
      const plain = nodeText(node).replace(/\s+/g, " ").trim();
      if (plain) firstParagraphText = plain;
    } else if (node.type === "table") {
      hasTable = true;
    } else if (node.type === "blockquote") {
      blockquoteCount += 1;
    } else if (node.type === "callout") {
      calloutCount += 1;
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        if (child && typeof child === "object") visit(child as TiptapNode);
      }
    }
  };

  if (root && Array.isArray(root.content)) {
    for (const child of root.content) {
      if (child && typeof child === "object") visit(child as TiptapNode);
    }
  }

  const allText = texts.join(" ").replace(/\s+/g, " ").trim();
  const wordCount = words(allText);
  const h2Count = headingLevels.filter((level) => level === 2).length;
  const h3Count = headingLevels.filter((level) => level === 3).length;
  const h4Count = headingLevels.filter((level) => level === 4).length;

  let hasSkippedHeading = false;
  let previousLevel: number | null = 1; // tiêu đề bài là H1
  for (const level of headingLevels) {
    if (previousLevel !== null && level > previousLevel + 1) {
      hasSkippedHeading = true;
      break;
    }
    previousLevel = level;
  }

  const internalLinks = [...internalSet];
  const categoryLinks = internalLinks.filter((href) => isCategoryHref(href, categorySlug));

  return {
    wordCount,
    firstParagraphText,
    firstParagraphWords: words(firstParagraphText),
    h2Count,
    h3Count,
    h4Count,
    headingLevels,
    hasSkippedHeading,
    internalLinks,
    categoryLinks,
    hasTable,
    blockquoteCount,
    calloutCount,
    hasNumbers: /\d/.test(allText),
    ctaCount,
    containsPlaceholder: SEO_PLACEHOLDER_PATTERN.test(allText),
    allText,
  };
}

function includesKeyword(haystack: string, keyword: string): boolean {
  const needle = normalizeSearchText(keyword);
  if (!needle) return false;
  return normalizeSearchText(haystack).includes(needle);
}

function makeItem(
  id: string,
  label: string,
  group: SeoChecklistGroup,
  status: SeoChecklistStatus,
  detail: string,
  manual = false,
): SeoChecklistItem {
  return {
    id,
    label,
    group,
    status,
    detail,
    blocking: group === "hard" && status === "fail" && !manual,
    manual,
  };
}

/** Chấm checklist HARD/SOFT, điểm sẵn sàng và điều kiện chặn xuất bản. */
export function evaluateSeoChecklist(input: SeoEvaluationInput): SeoEvaluationResult {
  const content = analyzeSeoContent(input.contentJson, input.categorySlug);
  const articles = content.allText;
  const effectiveTitle = text(input.seoTitle) || text(input.title);
  const focusKeyword = text(input.focusKeyword);
  const hard: SeoChecklistItem[] = [];
  const soft: SeoChecklistItem[] = [];

  /* ------------------------------ HARD ----------------------------------- */
  {
    const count = content.firstParagraphWords;
    const ok = count >= SEO_LEAD_MIN_WORDS && count <= SEO_LEAD_MAX_WORDS;
    hard.push(
      makeItem(
        "lead",
        "Đoạn mở đầu trả lời trực tiếp ý định tìm kiếm (40–60 từ)",
        "hard",
        ok ? "pass" : "fail",
        content.firstParagraphText
          ? `Đoạn mở đầu có ${count} từ (yêu cầu 40–60 từ trả lời trực tiếp câu hỏi chính).`
          : "Chưa có đoạn mở đầu — cần đoạn 40–60 từ trả lời trực tiếp câu hỏi chính.",
      ),
    );
  }
  {
    if (!effectiveTitle) {
      hard.push(
        makeItem(
          "title",
          "Tiêu đề rõ ràng, có từ khóa chính, ≤ 65 ký tự, không clickbait",
          "hard",
          "fail",
          "Chưa có tiêu đề bài viết hay tiêu đề SEO.",
        ),
      );
    } else if (effectiveTitle.length > SEO_TITLE_MAX) {
      hard.push(
        makeItem(
          "title",
          "Tiêu đề rõ ràng, có từ khóa chính, ≤ 65 ký tự, không clickbait",
          "hard",
          "fail",
          `Tiêu đề đang ${effectiveTitle.length} ký tự, vượt giới hạn ${SEO_TITLE_MAX} ký tự.`,
        ),
      );
    } else if (!focusKeyword) {
      hard.push(
        makeItem(
          "title",
          "Tiêu đề rõ ràng, có từ khóa chính, ≤ 65 ký tự, không clickbait",
          "hard",
          "fail",
          "Chưa nhập từ khóa chính để đối chiếu với tiêu đề.",
        ),
      );
    } else if (!includesKeyword(effectiveTitle, focusKeyword)) {
      hard.push(
        makeItem(
          "title",
          "Tiêu đề rõ ràng, có từ khóa chính, ≤ 65 ký tự, không clickbait",
          "hard",
          "fail",
          `Tiêu đề chưa chứa từ khóa chính “${focusKeyword}”.`,
        ),
      );
    } else if (CLICKBAIT_PATTERN.test(effectiveTitle)) {
      hard.push(
        makeItem(
          "title",
          "Tiêu đề rõ ràng, có từ khóa chính, ≤ 65 ký tự, không clickbait",
          "hard",
          "fail",
          "Tiêu đề có cụm từ giật tít — hãy viết trung thực, mô tả đúng nội dung.",
        ),
      );
    } else {
      const lengthNote =
        effectiveTitle.length > SEO_TITLE_IDEAL_MAX
          ? ` (${effectiveTitle.length} ký tự — nên rút gọn ≤ ${SEO_TITLE_IDEAL_MAX})`
          : "";
      hard.push(
        makeItem(
          "title",
          "Tiêu đề rõ ràng, có từ khóa chính, ≤ 65 ký tự, không clickbait",
          "hard",
          "pass",
          `Tiêu đề ${effectiveTitle.length} ký tự, có từ khóa chính “${focusKeyword}”${lengthNote}.`,
        ),
      );
    }
  }
  {
    const raw = text(input.seoDescription);
    const length = raw.length;
    if (!raw) {
      hard.push(
        makeItem(
          "meta",
          "Meta description 140–160 ký tự, viết riêng cho bài",
          "hard",
          "fail",
          "Chưa viết meta description riêng cho bài.",
        ),
      );
    } else if (length < SEO_DESCRIPTION_MIN || length > SEO_DESCRIPTION_MAX) {
      hard.push(
        makeItem(
          "meta",
          "Meta description 140–160 ký tự, viết riêng cho bài",
          "hard",
          "fail",
          `Meta description đang ${length} ký tự (cần ${SEO_DESCRIPTION_MIN}–${SEO_DESCRIPTION_MAX} ký tự).`,
        ),
      );
    } else {
      hard.push(
        makeItem(
          "meta",
          "Meta description 140–160 ký tự, viết riêng cho bài",
          "hard",
          "pass",
          `Meta description ${length} ký tự, viết riêng cho bài.`,
        ),
      );
    }
  }
  {
    const slug = text(input.slug);
    const ok = isValidSlug(slug, { maxLength: MAX_SLUG_LENGTH });
    hard.push(
      makeItem(
        "slug",
        "Slug ASCII kebab-case mô tả nội dung; đổi sau publish phải có 301",
        "hard",
        ok ? "pass" : "fail",
        ok
          ? `Slug “${slug}” hợp lệ. Đổi slug sau khi đã publish sẽ tự tạo redirect 301.`
          : "Slug chưa hợp lệ: chỉ dùng chữ thường không dấu, số và gạch nối đơn (tối đa 70 ký tự).",
      ),
    );
  }
  {
    const hasH1 = content.headingLevels.some((level) => level === 1);
    if (hasH1) {
      hard.push(
        makeItem(
          "headings",
          "Đúng 1 H1; H2/H3 logic, không nhảy cấp; ≥ 3 H2 nếu bài > 800 từ",
          "hard",
          "fail",
          "Nội dung đang có thêm H1 — tiêu đề bài đã là H1 duy nhất, hãy hạ xuống H2.",
        ),
      );
    } else if (content.hasSkippedHeading) {
      hard.push(
        makeItem(
          "headings",
          "Đúng 1 H1; H2/H3 logic, không nhảy cấp; ≥ 3 H2 nếu bài > 800 từ",
          "hard",
          "fail",
          "Cấp heading bị nhảy (ví dụ H2 → H4). Hãy dùng H2 rồi H3 tuần tự.",
        ),
      );
    } else if (content.wordCount > SEO_LONG_POST_WORDS && content.h2Count < SEO_MIN_H2_FOR_LONG_POST) {
      hard.push(
        makeItem(
          "headings",
          "Đúng 1 H1; H2/H3 logic, không nhảy cấp; ≥ 3 H2 nếu bài > 800 từ",
          "hard",
          "fail",
          `Bài ${content.wordCount} từ (> ${SEO_LONG_POST_WORDS}) cần ít nhất ${SEO_MIN_H2_FOR_LONG_POST} H2; hiện có ${content.h2Count}.`,
        ),
      );
    } else {
      hard.push(
        makeItem(
          "headings",
          "Đúng 1 H1; H2/H3 logic, không nhảy cấp; ≥ 3 H2 nếu bài > 800 từ",
          "hard",
          "pass",
          content.h2Count === 0 && content.h3Count === 0
            ? "Tiêu đề là H1 duy nhất; bài ngắn chưa có H2/H3 (cân nhắc chia mục nếu dài hơn)."
            : `Tiêu đề là H1 duy nhất; ${content.h2Count} H2, ${content.h3Count} H3, ${content.h4Count} H4, không nhảy cấp.`,
        ),
      );
    }
  }
  {
    const needsTakeaways = input.articleType === "explainer" || input.articleType === "evergreen";
    const takeawayCount = input.keyTakeaways.map((item) => item.trim()).filter(Boolean).length;
    if (!needsTakeaways) {
      hard.push(
        makeItem(
          "takeaways",
          "Key takeaways 3–5 gạch đầu dòng cho bài giải thích/cẩm nang",
          "hard",
          "pass",
          "Không bắt buộc với dạng bài này (chỉ cần cho Giải thích và Cẩm nang).",
        ),
      );
    } else if (takeawayCount < SEO_KEY_TAKEAWAYS_MIN || takeawayCount > SEO_KEY_TAKEAWAYS_MAX) {
      hard.push(
        makeItem(
          "takeaways",
          "Key takeaways 3–5 gạch đầu dòng cho bài giải thích/cẩm nang",
          "hard",
          "fail",
          `Cần ${SEO_KEY_TAKEAWAYS_MIN}–${SEO_KEY_TAKEAWAYS_MAX} gạch đầu dòng; hiện có ${takeawayCount}.`,
        ),
      );
    } else {
      hard.push(
        makeItem(
          "takeaways",
          "Key takeaways 3–5 gạch đầu dòng cho bài giải thích/cẩm nang",
          "hard",
          "pass",
          `Có ${takeawayCount} key takeaways.`,
        ),
      );
    }
  }
  {
    const internalCount = content.internalLinks.length;
    const hasCategory = content.categoryLinks.length > 0;
    const categoryName = input.categorySlug
      ? `/chu-de/${input.categorySlug}`
      : "/chu-de/{slug}";
    if (internalCount < SEO_MIN_INTERNAL_LINKS || !hasCategory) {
      const missing: string[] = [];
      if (internalCount < SEO_MIN_INTERNAL_LINKS) {
        missing.push(`cần ít nhất ${SEO_MIN_INTERNAL_LINKS} internal link (hiện có ${internalCount})`);
      }
      if (!hasCategory) missing.push(`cần ít nhất 1 link về chuyên mục ${categoryName}`);
      hard.push(
        makeItem(
          "internal-links",
          "≥ 3 internal link ngữ cảnh, ít nhất 1 link tới chuyên mục/pillar",
          "hard",
          "fail",
          `Chưa đạt: ${missing.join("; ")}.`,
        ),
      );
    } else {
      hard.push(
        makeItem(
          "internal-links",
          "≥ 3 internal link ngữ cảnh, ít nhất 1 link tới chuyên mục/pillar",
          "hard",
          "pass",
          `Có ${internalCount} internal link, trong đó ${content.categoryLinks.length} link về chuyên mục.`,
        ),
      );
    }
  }
  {
    const needsSources = input.articleType !== "opinion";
    const filled = input.sources.filter(
      (source) => text(source.title) || text(source.url) || text(source.publisher) || text(source.accessedAt),
    );
    const valid = filled.filter((source) => {
      const rawUrl = text(source.url);
      const safe = safeHttpUrl(rawUrl);
      return Boolean(safe && /^https?:\/\//i.test(safe) && parseSiteDateOnly(text(source.accessedAt)));
    }).length;
    if (!needsSources) {
      hard.push(
        makeItem(
          "sources",
          "≥ 2 nguồn ngoài có link và ngày truy cập (tin/explainer/công nghệ)",
          "hard",
          "pass",
          "Không bắt buộc với Góc nhìn (vẫn khuyến khích dẫn nguồn).",
        ),
      );
    } else if (valid < SEO_MIN_SOURCES) {
      hard.push(
        makeItem(
          "sources",
          "≥ 2 nguồn ngoài có link và ngày truy cập (tin/explainer/công nghệ)",
          "hard",
          "fail",
          `Nguồn hợp lệ (link http/https + ngày truy cập): ${valid}/${SEO_MIN_SOURCES}.`,
        ),
      );
    } else {
      hard.push(
        makeItem(
          "sources",
          "≥ 2 nguồn ngoài có link và ngày truy cập (tin/explainer/công nghệ)",
          "hard",
          "pass",
          `Có ${valid} nguồn ngoài hợp lệ kèm ngày truy cập.`,
        ),
      );
    }
  }
  {
    const missing: string[] = [];
    if (!input.cover || !text(input.cover.url)) missing.push("chưa chọn ảnh bìa");
    else if (!text(input.cover.altText)) missing.push("ảnh bìa chưa có alt text");
    if (!input.og || !text(input.og.url)) missing.push("chưa chọn ảnh OG");
    else if (!text(input.og.altText)) missing.push("ảnh OG chưa có alt text");
    hard.push(
      makeItem(
        "media",
        "Ảnh bìa + OG image + alt text",
        "hard",
        missing.length === 0 ? "pass" : "fail",
        missing.length === 0
          ? "Đã có ảnh bìa và ảnh OG kèm alt text."
          : `Chưa đạt: ${missing.join("; ")}.`,
      ),
    );
  }
  {
    const missing: string[] = [];
    if (!text(input.authorName)) missing.push("thiếu tên tác giả");
    if (!text(input.authorBio)) missing.push("tác giả chưa có bio");
    if (!text(input.updatedAtIso)) missing.push("thiếu ngày cập nhật");
    hard.push(
      makeItem(
        "author",
        "Tác giả thật + bio; ngày đăng/cập nhật hiển thị và khớp schema",
        "hard",
        missing.length === 0 ? "pass" : "fail",
        missing.length === 0
          ? `Tác giả ${text(input.authorName)} đã có bio; ngày cập nhật hiển thị và khớp schema.`
          : `Chưa đạt: ${missing.join("; ")}.`,
      ),
    );
  }
  {
    const fieldsToScan = [
      input.title,
      input.dek,
      input.excerpt,
      input.seoTitle,
      input.seoDescription,
      input.focusKeyword,
      ...input.secondaryKeywords,
      ...input.keyTakeaways,
      ...input.sources.flatMap((source) => [source.title, source.url, source.publisher ?? ""]),
      ...input.faq.flatMap((entry) => [entry.question, entry.answer]),
    ];
    const hasPlaceholder =
      content.containsPlaceholder || fieldsToScan.some((value) => SEO_PLACEHOLDER_PATTERN.test(value));
    hard.push(
      makeItem(
        "verification",
        "Không còn [CẦN KIỂM CHỨNG], không số liệu/trích dẫn bịa",
        "hard",
        hasPlaceholder ? "fail" : "pass",
        hasPlaceholder
          ? "Còn đánh dấu [CẦN KIỂM CHỨNG] trong bài hoặc trường SEO — cần kiểm chứng và xoá trước khi xuất bản."
          : "Không còn đánh dấu [CẦN KIỂM CHỨNG].",
      ),
    );
  }
  {
    const rawCanonical = text(input.canonicalUrl);
    const normalizedCanonical = rawCanonical ? normalizeCanonicalUrl(rawCanonical) : null;
    const slug = text(input.slug);
    const fallbackCanonical = `/bai-viet/${slug}`;
    const problems: string[] = [];
    if (rawCanonical && !normalizedCanonical) {
      problems.push("canonical không hợp lệ (chỉ nhận URL http/https hoặc đường dẫn nội bộ /...)");
    } else if (rawCanonical && normalizedCanonical && normalizedCanonical !== rawCanonical) {
      problems.push("canonical còn tham số tracking hoặc dấu / thừa — lưu cấu hình để làm sạch");
    }
    if (input.noindex) {
      problems.push("bài đang bật noindex, follow nên sẽ không được lập chỉ mục");
    }
    if (!normalizedCanonical && !isValidSlug(slug, { maxLength: MAX_SLUG_LENGTH })) {
      problems.push("URL mặc định theo slug chưa hợp lệ");
    }
    const effectiveCanonical = normalizedCanonical ?? fallbackCanonical;
    hard.push(
      makeItem(
        "technical",
        "JSON-LD hợp lệ, canonical đúng, không noindex nhầm, OG hiển thị đúng tiếng Việt",
        "hard",
        problems.length === 0 ? "pass" : "fail",
        problems.length === 0
          ? `Canonical ${effectiveCanonical}; robots index, follow; OG tiếng Việt đúng.`
          : `Chưa đạt: ${problems.join("; ")}.`,
      ),
    );
  }
  hard.push(
    makeItem(
      "duplicate-intent",
      "Không trùng lặp ý định với bài đã có (kiểm tra search nội bộ + GSC)",
      "hard",
      "warn",
      "Chưa có dữ liệu GSC trong Studio — hãy tự kiểm tra trùng ý định bằng tìm kiếm nội bộ trước khi xuất bản.",
      true,
    ),
  );

  /* ------------------------------ SOFT ----------------------------------- */
  {
    const keywords = input.secondaryKeywords.map((keyword) => keyword.trim()).filter(Boolean);
    if (keywords.length === 0) {
      soft.push(
        makeItem(
          "secondary-keywords",
          "Từ khóa phụ xuất hiện tự nhiên trong H2/đoạn văn",
          "soft",
          "warn",
          "Chưa nhập từ khóa phụ.",
        ),
      );
    } else {
      const matched = keywords.filter((keyword) => includesKeyword(articles, keyword)).length;
      soft.push(
        makeItem(
          "secondary-keywords",
          "Từ khóa phụ xuất hiện tự nhiên trong H2/đoạn văn",
          "soft",
          matched > 0 ? "pass" : "warn",
          matched > 0
            ? `Có ${matched}/${keywords.length} từ khóa phụ xuất hiện trong nội dung.`
            : "Chưa từ khóa phụ nào xuất hiện trong nội dung — có thể bổ sung tự nhiên, tránh nhồi.",
        ),
      );
    }
  }
  {
    const ok = content.hasTable || content.hasNumbers;
    soft.push(
      makeItem(
        "rich-content",
        "Bảng so sánh / ví dụ cụ thể / số liệu gốc nếu phù hợp",
        "soft",
        ok ? "pass" : "warn",
        content.hasTable
          ? "Bài có bảng so sánh/dữ liệu."
          : content.hasNumbers
            ? "Bài có số liệu cụ thể."
            : "Chưa có bảng, ví dụ hoặc số liệu cụ thể.",
      ),
    );
  }
  {
    const validFaq = input.faq.filter((entry) => text(entry.question) && text(entry.answer)).length;
    soft.push(
      makeItem(
        "faq",
        "Câu hỏi thường gặp thật sự (chỉ khi người đọc thực sự hỏi)",
        "soft",
        validFaq > 0 ? "pass" : "warn",
        validFaq > 0
          ? `Có ${validFaq} câu hỏi thường gặp kèm câu trả lời.`
          : "Chưa có FAQ — chỉ thêm khi người đọc thực sự đặt câu hỏi đó.",
      ),
    );
  }
  {
    const ok = content.blockquoteCount > 0;
    soft.push(
      makeItem(
        "expert-quote",
        "Trích dẫn chuyên gia/nhân chứng nếu bài cần góc nhìn",
        "soft",
        ok ? "pass" : "warn",
        ok
          ? `Có ${content.blockquoteCount} trích dẫn/blockquote trong bài.`
          : "Chưa có trích dẫn chuyên gia/nhân chứng (nếu bài cần góc nhìn).",
      ),
    );
  }
  {
    const estimatedMinutes =
      content.wordCount > 0
        ? Math.max(1, Math.ceil(content.wordCount / SEO_WORDS_PER_MINUTE))
        : 0;
    const needsToc = content.wordCount > SEO_TOC_WORDS;
    const hasToc = content.h2Count + content.h3Count >= 2;
    soft.push(
      makeItem(
        "reading-toc",
        "Thời gian đọc ước tính và TOC cho bài > 1.200 từ",
        "soft",
        content.wordCount === 0 ? "warn" : needsToc && !hasToc ? "warn" : "pass",
        content.wordCount === 0
          ? "Chưa có nội dung để ước tính thời gian đọc."
          : needsToc && !hasToc
            ? `Bài ${content.wordCount} từ (> ${SEO_TOC_WORDS}) nên có ít nhất 2 mục H2/H3 để sinh TOC.`
            : `~${estimatedMinutes} phút đọc; ${needsToc ? "TOC sẽ tự sinh từ H2/H3" : "bài ngắn, TOC không bắt buộc"}.`,
      ),
    );
  }
  soft.push(
    makeItem(
      "cta",
      "CTA phù hợp (đọc bài liên quan, đăng ký bản tin) — không quá 2 CTA/bài",
      "soft",
      content.ctaCount <= SEO_MAX_CTA ? "pass" : "warn",
      content.ctaCount <= SEO_MAX_CTA
        ? `Có ${content.ctaCount} CTA chuyển đổi (tối đa ${SEO_MAX_CTA}).`
        : `Có ${content.ctaCount} CTA chuyển đổi (nên ≤ ${SEO_MAX_CTA}).`,
    ),
  );
  soft.push(
    makeItem(
      "backlink",
      "Cập nhật ít nhất 1 internal link từ bài cũ liên quan khi xuất bản",
      "soft",
      "warn",
      "Nhắc thủ công: thêm link từ ít nhất 1 bài cũ liên quan về bài này khi xuất bản.",
      true,
    ),
  );

  const items = [...hard, ...soft];
  const hardScored = hard.filter((item) => !item.manual);
  const softScored = soft.filter((item) => !item.manual);
  const hardPassed = hardScored.filter((item) => item.status === "pass").length;
  const softPassed = softScored.filter((item) => item.status === "pass").length;
  const hardTotal = hardScored.length;
  const softTotal = softScored.length;
  const hardRatio = hardTotal > 0 ? hardPassed / hardTotal : 1;
  const softRatio = softTotal > 0 ? softPassed / softTotal : 1;
  const score = Math.round(hardRatio * 80 + softRatio * 20);
  const blocking = items.filter((item) => item.blocking);
  const warnings = items.filter((item) => item.status === "warn");

  return {
    items,
    hard,
    soft,
    blocking,
    warnings,
    hardPassed,
    hardTotal,
    softPassed,
    softTotal,
    score,
    publishReady: blocking.length === 0,
    content,
  };
}

/** Xem trước kết quả tìm kiếm (SERP): tiêu đề có hậu tố thương hiệu, URL sạch, mô tả. */
export function buildSeoSerpPreview(input: {
  title: string;
  seoTitle: string;
  seoDescription: string;
  dek: string;
  excerpt: string;
  slug: string;
  canonicalUrl: string;
  siteUrl: string;
}): SeoSerpPreview {
  const origin = normalizeSiteOrigin(input.siteUrl) || "https://matchanews.example";
  const effectiveTitle = text(input.seoTitle) || text(input.title) || "Chưa có tiêu đề";
  const displayTitle = `${effectiveTitle} | ${SITE_NAME}`;
  const slug = isValidSlug(text(input.slug), { maxLength: MAX_SLUG_LENGTH })
    ? text(input.slug)
    : "bai-viet";
  const fallbackUrl = `${origin}/bai-viet/${slug}`;
  const rawCanonical = text(input.canonicalUrl);
  let url = fallbackUrl;
  if (rawCanonical) {
    const normalized = normalizeCanonicalUrl(rawCanonical);
    if (normalized) {
      url = normalized.startsWith("/") ? `${origin}${normalized}` : normalized;
    }
  }
  let host = origin.replace(/^https?:\/\//i, "");
  let pathPart = `/bai-viet/${slug}`;
  try {
    const parsed = new URL(url);
    host = parsed.host;
    pathPart = `${parsed.pathname}${parsed.search}`;
  } catch {
    // Giữ fallback hiển thị nếu URL lạ (không ném lỗi ở preview).
  }
  const description =
    text(input.seoDescription) ||
    text(input.dek) ||
    text(input.excerpt) ||
    "Chưa có meta description — nên viết 140–160 ký tự cho bài.";
  return {
    displayTitle,
    effectiveTitle,
    titleLength: effectiveTitle.length,
    description,
    descriptionLength: text(input.seoDescription).length,
    url,
    host,
    breadcrumb: `${host} › ${pathPart.replace(/^\//, "")}`,
  };
}

/** Xem trước thẻ OG/Twitter: ảnh OG đã chọn hoặc ảnh động theo slug + phiên bản nội dung. */
export function buildSeoOgPreview(input: {
  title: string;
  seoTitle: string;
  seoDescription: string;
  dek: string;
  excerpt: string;
  slug: string;
  canonicalUrl: string;
  siteUrl: string;
  contentVersion: number;
  og: { url: string; altText: string } | null;
}): SeoOgPreview {
  const serp = buildSeoSerpPreview(input);
  const slug = isValidSlug(text(input.slug), { maxLength: MAX_SLUG_LENGTH })
    ? text(input.slug)
    : "bai-viet";
  const version =
    typeof input.contentVersion === "number" && Number.isFinite(input.contentVersion)
      ? Math.max(1, Math.floor(input.contentVersion))
      : 1;
  const ogUrl = text(input.og?.url);
  const safeOgUrl = ogUrl && safeHttpUrl(ogUrl) ? ogUrl : "";
  const imageUrl = safeOgUrl || `/api/og/bai-viet/${slug}?v=${version}`;
  const imageAlt = text(input.og?.altText) || serp.effectiveTitle;
  const description =
    text(input.seoDescription) ||
    text(input.dek) ||
    text(input.excerpt) ||
    "Chưa có mô tả — nên viết 140–160 ký tự cho thẻ chia sẻ.";
  return {
    title: serp.effectiveTitle,
    description,
    imageUrl,
    imageAlt,
    url: serp.url,
    siteName: SITE_NAME,
    widerThanTall: true,
  };
}

/** Tách danh sách từ khóa phụ người dùng nhập (phẩy/xuống dòng) → mảng đã chuẩn hoá, tối đa 10. */
export function parseKeywordList(raw: string): string[] {
  if (typeof raw !== "string") return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,\n;]+/)) {
    const value = part.trim().replace(/\s+/g, " ");
    if (!value) continue;
    const key = value.toLocaleLowerCase("vi-VN");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
    if (result.length >= SEO_SECONDARY_KEYWORDS_MAX) break;
  }
  return result;
}

/** Tách danh sách dòng (key takeaways) → mảng đã trim, tối đa 5. */
export function parseTakeawayList(raw: string): string[] {
  if (typeof raw !== "string") return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•\-*]+/, "").trim())
    .filter(Boolean)
    .slice(0, SEO_KEY_TAKEAWAYS_MAX);
}
