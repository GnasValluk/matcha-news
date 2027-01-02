/**
 * Hàm thuần dựng dữ liệu trang bài viết (P2-05) từ các dòng DB đã join.
 *
 * - Nội dung luôn được render lại từ `contentJson` qua allowlist renderer
 *   (`validateTiptapDoc` → `renderTiptapDoc`); không tin HTML lưu sẵn.
 * - Bài chỉ hiển thị khi `published` + `public` + `published_at <= now`.
 * - Bài liên quan xếp theo điểm cùng chuyên mục/tag, rồi mới tới ngày đăng.
 */
import { getCurrentDate, parseDateOrNull, toUtcIsoString } from "@/lib/date";
import { rawText } from "@/lib/editor/extract";
import { renderTiptapDoc } from "@/lib/editor/render";
import { validateTiptapDoc } from "@/lib/editor/schema";
import type { TiptapDoc, TocEntry } from "@/lib/editor/types";
import { safeHttpUrl } from "@/lib/editor/url";
import { normalizeCanonicalUrl } from "@/lib/seo/url";
import {
  ARTICLE_TYPES,
  type ArticleAuthor,
  type ArticleAuthorRecord,
  type ArticleDetail,
  type ArticleFaq,
  type ArticleImage,
  type ArticleMediaRecord,
  type ArticlePageInput,
  type ArticlePageResult,
  type ArticleRelatedPost,
  type ArticleRobots,
  type ArticleSource,
  type ArticleTag,
  type ArticleTagRecord,
  type ArticleType,
  type RelatedPostRecord,
} from "./types";

export const RELATED_POSTS_LIMIT = 3;

export const ARTICLE_TYPE_LABELS: Readonly<Record<ArticleType, string>> = {
  news: "Thời sự",
  explainer: "Giải thích",
  feature: "Phóng sự",
  opinion: "Góc nhìn",
  radar: "Radar",
  evergreen: "Cẩm nang",
};

/** Ghép URL tuyệt đối cho chia sẻ / JSON-LD từ canonical tương đối hoặc tuyệt đối. */
export function toAbsoluteUrl(siteUrl: string, href: string): string {
  if (/^https?:\/\//i.test(href)) return href;
  const base = siteUrl.replace(/\/+$/, "");
  return `${base}${href.startsWith("/") ? href : `/${href}`}`;
}

const SOCIAL_LABELS: Readonly<Record<string, string>> = {
  facebook: "Facebook",
  x: "X",
  linkedin: "LinkedIn",
  website: "Website",
  threads: "Threads",
};
const ARTICLE_TYPE_SET: ReadonlySet<string> = new Set(ARTICLE_TYPES);

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

function normalizeArticleType(raw: string): ArticleType {
  return ARTICLE_TYPE_SET.has(raw) ? (raw as ArticleType) : "explainer";
}

function normalizeToc(raw: readonly TocEntry[] | null | undefined): TocEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const entries: TocEntry[] = [];
  for (const item of raw) {
    const id = text(item?.id);
    const label = text(item?.text);
    const level = Number(item?.level);
    if (!id || !label || seen.has(id) || (level !== 2 && level !== 3 && level !== 4)) continue;
    seen.add(id);
    entries.push({ id, text: label, level });
  }
  return entries;
}

function normalizeImage(
  media: ArticleMediaRecord | null | undefined,
  fallbackAlt: string,
): ArticleImage | undefined {
  if (!media) return undefined;
  const src = safeHttpUrl(media.url);
  if (!src) return undefined;
  const width = Number.isFinite(media.width) && media.width > 0 ? Math.round(media.width) : 1200;
  const height = Number.isFinite(media.height) && media.height > 0 ? Math.round(media.height) : 630;
  const caption = text(media.caption);
  const credit = text(media.credit);
  return {
    src,
    alt: text(media.altText) || fallbackAlt,
    width,
    height,
    ...(caption ? { caption } : {}),
    ...(credit ? { credit } : {}),
  };
}

function normalizeSocialLinks(
  raw: Readonly<Record<string, string | undefined>> | null | undefined,
): { label: string; href: string }[] {
  if (!raw) return [];
  const links: { label: string; href: string }[] = [];
  for (const [key, value] of Object.entries(raw)) {
    const href = safeHttpUrl(value);
    if (!href || !/^https?:\/\//i.test(href)) continue;
    links.push({ label: SOCIAL_LABELS[key] ?? key, href });
  }
  return links;
}

function normalizeAuthor(raw: ArticleAuthorRecord): ArticleAuthor {
  const slug = text(raw.slug) || "ban-bien-tap";
  const name = text(raw.displayName) || "Ban biên tập";
  const bio = text(raw.bio);
  const expertise = Array.isArray(raw.expertise)
    ? raw.expertise.map((item) => text(item)).filter((item) => item.length > 0)
    : [];
  const avatar = normalizeImage(raw.avatar, `Ảnh đại diện ${name}`);
  return {
    id: raw.id,
    slug,
    name,
    href: `/tac-gia/${slug}`,
    ...(bio ? { bio } : {}),
    expertise,
    socialLinks: normalizeSocialLinks(raw.socialLinks),
    ...(avatar ? { avatar } : {}),
  };
}

function normalizeTags(raw: readonly ArticleTagRecord[]): ArticleTag[] {
  const seen = new Set<string>();
  const tags: ArticleTag[] = [];
  for (const tag of raw) {
    const slug = text(tag.slug);
    const name = text(tag.name);
    if (!slug || !name || seen.has(slug)) continue;
    seen.add(slug);
    tags.push({ slug, name, href: `/tag/${slug}` });
  }
  return tags;
}

function normalizeTakeaways(raw: readonly { text?: string | null }[] | null | undefined): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => text(item?.text)).filter((item) => item.length > 0);
}

function normalizeFaq(
  raw: readonly { question?: string | null; answer?: string | null }[] | null | undefined,
): ArticleFaq[] {
  if (!Array.isArray(raw)) return [];
  const entries: ArticleFaq[] = [];
  for (const item of raw) {
    const question = text(item?.question);
    const answer = text(item?.answer);
    if (!question || !answer) continue;
    entries.push({ question, answer });
  }
  return entries;
}

function normalizeSources(
  raw:
    | readonly {
        title?: string | null;
        url?: string | null;
        publisher?: string | null;
        accessed_at?: string | null;
      }[]
    | null
    | undefined,
): ArticleSource[] {
  if (!Array.isArray(raw)) return [];
  const sources: ArticleSource[] = [];
  for (const item of raw) {
    const url = safeHttpUrl(item?.url);
    if (!url || !/^https?:\/\//i.test(url)) continue;
    const publisher = text(item?.publisher);
    const title = text(item?.title) || publisher || url;
    const accessed = item?.accessed_at ? parseDateOrNull(item.accessed_at) : null;
    sources.push({
      title,
      url,
      ...(publisher ? { publisher } : {}),
      ...(accessed ? { accessedAt: toUtcIsoString(accessed) } : {}),
    });
  }
  return sources;
}

function normalizeKeywords(
  tags: readonly ArticleTag[],
  focusKeyword: string | null | undefined,
  secondaryKeywords: readonly string[] | null | undefined,
): string[] {
  const seen = new Set<string>();
  const keywords: string[] = [];
  const push = (value: unknown): void => {
    const trimmed = text(value);
    if (!trimmed) return;
    const key = trimmed.toLocaleLowerCase("vi-VN");
    if (seen.has(key)) return;
    seen.add(key);
    keywords.push(trimmed);
  };
  for (const tag of tags) push(tag.name);
  push(focusKeyword);
  if (Array.isArray(secondaryKeywords)) {
    for (const keyword of secondaryKeywords) push(keyword);
  }
  return keywords;
}

function normalizeCanonical(raw: string | null | undefined, slug: string): string {
  const fallback = `/bai-viet/${slug}`;
  const value = text(raw);
  if (!value) return fallback;
  // Bỏ utm_*/fbclid…, hash và dấu `/` cuối; chỉ nhận URL http(s) hoặc đường dẫn nội bộ.
  return normalizeCanonicalUrl(value) ?? fallback;
}

function resolveContent(raw: unknown): { html: string; toc: TocEntry[]; dropCap: boolean } {
  if (!raw || typeof raw !== "object") {
    return { html: "", toc: [], dropCap: false };
  }
  const validation = validateTiptapDoc(raw);
  if (!validation.ok) return { html: "", toc: [], dropCap: false };
  const doc: TiptapDoc = validation.doc;
  const { html, toc } = renderTiptapDoc(doc);
  return { html, toc, dropCap: detectDropCap(doc) };
}

/** Drop cap chỉ bật khi khối mở đầu là đoạn văn bắt đầu bằng chữ cái Unicode (kể cả tiếng Việt có dấu). */
export function detectDropCap(doc: TiptapDoc | null): boolean {
  const first = doc?.content?.[0];
  if (!first || first.type !== "paragraph") return false;
  const plain = rawText(first).trimStart();
  return /^\p{L}/u.test(plain);
}

function toVisiblePublished(
  row: { status: string; visibility: string; publishedAt?: Date | string | null },
  now: Date,
): Date | null {
  if (row.status !== "published" || row.visibility !== "public") return null;
  if (row.publishedAt === null || row.publishedAt === undefined) return null;
  const published = parseDateOrNull(row.publishedAt);
  if (!published) return null;
  if (published.getTime() > now.getTime()) return null;
  return published;
}

interface VisibleRelated extends RelatedPostRecord {
  published: Date;
  publishedIso: string;
}

function toVisibleRelated(row: RelatedPostRecord, now: Date): VisibleRelated | null {
  const published = toVisiblePublished(row, now);
  if (!published) return null;
  return { ...row, published, publishedIso: toUtcIsoString(published) };
}

function toRelatedPost(row: VisibleRelated): ArticleRelatedPost {
  const author = text(row.authorName);
  const coverUrl = safeHttpUrl(row.coverUrl);
  const excerpt = text(row.dek) || text(row.excerpt);
  const image = coverUrl
    ? {
        src: coverUrl,
        alt: text(row.coverAlt) || row.title,
        ...(text(row.coverCredit) ? { credit: text(row.coverCredit) } : {}),
      }
    : undefined;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt,
    href: `/bai-viet/${row.slug}`,
    category: { name: row.categoryName, href: `/chu-de/${row.categorySlug}` },
    ...(author ? { author } : {}),
    publishedAt: row.publishedIso,
    readingMinutes: Number.isFinite(row.readingMinutes) ? Math.max(0, row.readingMinutes) : 0,
    ...(image ? { image } : {}),
  };
}

export function selectRelatedPosts(
  records: readonly RelatedPostRecord[],
  current: { id: string; categoryId: string; tagIds: readonly string[] },
  options: { now?: Date | string; limit?: number } = {},
): ArticleRelatedPost[] {
  const requestedNow = options.now ?? getCurrentDate();
  const now = parseDateOrNull(requestedNow) ?? getCurrentDate();
  const limit =
    typeof options.limit === "number" && options.limit >= 0
      ? Math.floor(options.limit)
      : RELATED_POSTS_LIMIT;
  const currentTags = new Set(current.tagIds);
  const seen = new Set<string>();

  const ranked = records
    .map((row) => toVisibleRelated(row, now))
    .filter((row): row is VisibleRelated => row !== null)
    .filter((row) => {
      if (row.id === current.id || seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    })
    .map((row) => {
      const sharedTags = (row.tagIds ?? []).filter((tagId) => currentTags.has(tagId)).length;
      const score = (row.categoryId === current.categoryId ? 4 : 0) + sharedTags * 3;
      return { row, score };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.row.published.getTime() - a.row.published.getTime() ||
        a.row.id.localeCompare(b.row.id),
    );

  return ranked.slice(0, limit).map(({ row }) => toRelatedPost(row));
}

export function buildArticlePageData(
  input: ArticlePageInput,
  options: { now?: Date | string; relatedLimit?: number } = {},
): ArticlePageResult {
  const requestedNow = options.now ?? getCurrentDate();
  const now = parseDateOrNull(requestedNow) ?? getCurrentDate();
  const row = input.article;
  const published = toVisiblePublished(row, now);
  if (!published) return createEmptyArticleResult(true);

  const publishedIso = toUtcIsoString(published);
  const updatedParsed = row.contentUpdatedAt ? parseDateOrNull(row.contentUpdatedAt) : null;
  const updated = updatedParsed ?? published;
  const updatedIso = toUtcIsoString(updated);
  const content = resolveContent(row.contentJson);
  const toc = row.contentJson ? content.toc : normalizeToc(row.toc);
  const cover = normalizeImage(row.cover, text(row.title) || "Ảnh minh hoạ bài viết");
  const og = normalizeImage(row.og, text(row.title) || "Ảnh chia sẻ bài viết");
  const title = text(row.title);
  const dek = text(row.dek);
  const excerpt = text(row.excerpt);
  const seoTitle = text(row.seoTitle) || title;
  const seoDescription = text(row.seoDescription) || dek || excerpt || seoTitle;
  const tags = normalizeTags(input.tags);
  const categoryName = text(row.category.name) || "Chuyên mục";
  const categorySlug = text(row.category.slug) || "khac";
  const author = normalizeAuthor(row.author);
  const readingMinutes = Number.isFinite(row.readingMinutes)
    ? Math.max(0, Math.floor(row.readingMinutes))
    : 0;
  const contentVersion =
    typeof row.contentVersion === "number" && Number.isFinite(row.contentVersion)
      ? Math.max(1, Math.floor(row.contentVersion))
      : 1;

  const article: ArticleDetail = {
    id: row.id,
    slug: row.slug,
    href: `/bai-viet/${row.slug}`,
    title,
    seoTitle,
    seoDescription,
    dek,
    excerpt,
    articleType: normalizeArticleType(row.articleType),
    publishedAt: publishedIso,
    updatedAt: updatedIso,
    isUpdated: updated.getTime() > published.getTime(),
    contentVersion,
    readingMinutes,
    contentHtml: content.html,
    dropCap: content.dropCap,
    toc,
    category: { slug: categorySlug, name: categoryName, href: `/chu-de/${categorySlug}` },
    tags,
    author,
    ...(cover ? { cover } : {}),
    ...(og ? { og } : {}),
    noindex: Boolean(row.noindex),
    canonicalUrl: normalizeCanonical(row.canonicalUrl, row.slug),
    keyTakeaways: normalizeTakeaways(row.keyTakeaways),
    faq: normalizeFaq(row.faq),
    sources: normalizeSources(row.sources),
    keywords: normalizeKeywords(tags, row.focusKeyword, row.secondaryKeywords),
  };

  const related = selectRelatedPosts(
    input.related,
    {
      id: row.id,
      categoryId: row.category.id,
      tagIds: row.tagIds ?? [],
    },
    { now, limit: options.relatedLimit },
  );

  return { article, related, dataAvailable: true };
}

/** Dữ liệu rỗng an toàn: thiếu env/DB (CI build) hoặc không tìm thấy bài. */
export function createEmptyArticleResult(dataAvailable = false): ArticlePageResult {
  return { article: null, related: [], dataAvailable };
}

/**
 * Robots cho trang bài viết: preview/non-production luôn `noindex, nofollow`;
 * bài bị đánh dấu `noindex` (ví dụ bài mẫu) dùng `noindex, follow` để link nội bộ vẫn được theo.
 */
export function getArticleRobots(input: {
  articleNoindex: boolean;
  siteIndexable: boolean;
}): ArticleRobots {
  if (!input.siteIndexable) return { index: false, follow: false };
  if (input.articleNoindex) return { index: false, follow: true };
  return { index: true, follow: true };
}

export function buildArticleBreadcrumbs(
  article: Pick<ArticleDetail, "title" | "category">,
): { label: string; href?: string }[] {
  return [
    { label: "Trang chủ", href: "/" },
    { label: article.category.name, href: article.category.href },
    { label: article.title },
  ];
}
