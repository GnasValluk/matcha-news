/**
 * Hàm thuần dựng dữ liệu trang chuyên mục / tag / tác giả (P2-06).
 *
 * - Chỉ hiển thị bài `published` + `public` + `published_at <= now`.
 * - Luật index dùng chung `src/features/seo/indexability.ts`:
 *   category (mô tả + ≥ 2 bài), tag (mô tả + ≥ 3 bài), author (bio + ≥ 1 bài).
 * - Phân trang dùng `src/lib/pagination.ts`: `?page=2` self-canonical, trang 1
 *   không kèm `page`; số trang vượt quá bị kẹp về trang cuối.
 */
import {
  evaluateAuthorIndexability,
  evaluateCategoryIndexability,
  evaluateTagIndexability,
  ROBOTS_NOINDEX_NOFOLLOW,
  type IndexabilityDecision,
} from "@/features/seo/indexability";
import { getCurrentDate, parseDateOrNull, toUtcIsoString } from "@/lib/date";
import { safeHttpUrl } from "@/lib/editor/url";
import {
  buildPageHref,
  paginateItems,
  type PageParam,
  type PaginationMeta,
} from "@/lib/pagination";
import { isValidSlug } from "@/lib/slug";
import type {
  AuthorPageData,
  CategoryPageData,
  TagPageData,
  TaxonomyAuthorBase,
  TaxonomyAuthorProfile,
  TaxonomyAuthorAvatar,
  TaxonomyBreadcrumb,
  TaxonomyCategoryBase,
  TaxonomyPageBase,
  TaxonomyPost,
  TaxonomyPostRecord,
  TaxonomyProfileRecord,
  TaxonomySocialLink,
  TaxonomyTagBase,
} from "./types";

export interface BuildTaxonomyPageOptions {
  page?: PageParam;
  now?: Date | string;
}

export interface TaxonomyRobots {
  index: boolean;
  follow: boolean;
  /** Giá trị `<meta name="robots">`. */
  robots: string;
}

interface VisiblePost {
  post: TaxonomyPost;
  published: Date;
}

const SOCIAL_LINKS: readonly (readonly [key: string, label: string])[] = [
  ["facebook", "Facebook"],
  ["x", "X"],
  ["linkedin", "LinkedIn"],
  ["threads", "Threads"],
  ["website", "Website"],
];

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function resolveNow(input?: Date | string): Date {
  const requested = input ?? getCurrentDate();
  return parseDateOrNull(requested) ?? getCurrentDate();
}

/** Chỉ link xã hội tuyệt đối http(s), bỏ khoảng trắng/credentials/link lạ. */
function absoluteHttpUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!/^https?:\/\//i.test(value)) return null;
  return safeHttpUrl(value);
}

function toVisiblePost(row: TaxonomyPostRecord, now: Date): VisiblePost | null {
  if (row.status !== "published" || row.visibility !== "public") return null;
  if (row.publishedAt === null || row.publishedAt === undefined) return null;
  const published = parseDateOrNull(row.publishedAt);
  if (!published || published.getTime() > now.getTime()) return null;

  const title = text(row.title);
  const slug = text(row.slug);
  if (!title || !isValidSlug(slug)) return null;

  const categorySlug = text(row.categorySlug);
  const categoryName = text(row.categoryName) || "Chuyên mục";
  const author = text(row.authorName);
  const coverUrl = safeHttpUrl(row.coverUrl);
  const coverCredit = text(row.coverCredit);
  const image = coverUrl
    ? {
        src: coverUrl,
        alt: text(row.coverAlt) || title,
        ...(coverCredit ? { credit: coverCredit } : {}),
      }
    : undefined;
  const readingMinutes =
    typeof row.readingMinutes === "number" && Number.isFinite(row.readingMinutes)
      ? Math.max(0, Math.floor(row.readingMinutes))
      : 0;

  const post: TaxonomyPost = {
    id: row.id,
    slug,
    title,
    excerpt: text(row.dek) || text(row.excerpt),
    href: `/bai-viet/${slug}`,
    category: {
      name: categoryName,
      ...(isValidSlug(categorySlug) ? { href: `/chu-de/${categorySlug}` } : {}),
    },
    ...(author ? { author } : {}),
    publishedAt: toUtcIsoString(published),
    readingMinutes,
    ...(image ? { image } : {}),
  };
  return { post, published };
}

function visiblePosts(records: readonly TaxonomyPostRecord[], now: Date): VisiblePost[] {
  const seen = new Set<string>();
  const visible: VisiblePost[] = [];
  for (const row of records) {
    const item = toVisiblePost(row, now);
    if (!item || seen.has(item.post.id)) continue;
    seen.add(item.post.id);
    visible.push(item);
  }
  return visible.sort(
    (a, b) => b.published.getTime() - a.published.getTime() || a.post.id.localeCompare(b.post.id),
  );
}

function buildPageBase(input: {
  basePath: string;
  heading: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  visible: readonly VisiblePost[];
  page?: PageParam;
  indexability: IndexabilityDecision;
}): TaxonomyPageBase {
  const posts = input.visible.map((item) => item.post);
  const { items, meta }: { items: TaxonomyPost[]; meta: PaginationMeta } = paginateItems(posts, {
    page: input.page,
  });
  return {
    basePath: input.basePath,
    canonicalPath: buildPageHref(input.basePath, meta.page),
    heading: input.heading,
    description: input.description,
    seoTitle: input.seoTitle,
    seoDescription: input.seoDescription,
    breadcrumbs: buildTaxonomyBreadcrumbs(input.heading),
    posts: items,
    pagination: meta,
    publishedPostCount: posts.length,
    indexability: input.indexability,
  };
}

/** Breadcrumb 2 cấp: Trang chủ → tên chuyên mục/tag/tác giả (trang hiện tại). */
export function buildTaxonomyBreadcrumbs(heading: string): TaxonomyBreadcrumb[] {
  return [{ label: "Trang chủ", href: "/" }, { label: heading }];
}

export function buildCategoryPageData(
  input: TaxonomyCategoryBase,
  options: BuildTaxonomyPageOptions = {},
): CategoryPageData {
  const now = resolveNow(options.now);
  const slug = text(input.category.slug);
  const name = text(input.category.name) || "Chuyên mục";
  const description = text(input.category.description);
  const visible = visiblePosts(input.posts, now);
  const indexability = evaluateCategoryIndexability({
    description,
    publishedPostCount: visible.length,
  });
  const seoTitle = text(input.category.seoTitle) || `${name} — Chuyên mục`;
  const seoDescription =
    text(input.category.seoDescription) ||
    description ||
    `Các bài viết thuộc chuyên mục ${name} trên Matcha @ News.`;

  return {
    kind: "category",
    category: { slug, name, description },
    ...buildPageBase({
      basePath: `/chu-de/${slug}`,
      heading: name,
      description,
      seoTitle,
      seoDescription,
      visible,
      page: options.page,
      indexability,
    }),
  };
}

export function buildTagPageData(
  input: TaxonomyTagBase,
  options: BuildTaxonomyPageOptions = {},
): TagPageData {
  const now = resolveNow(options.now);
  const slug = text(input.tag.slug);
  const name = text(input.tag.name) || "Thẻ chủ đề";
  const description = text(input.tag.description);
  const visible = visiblePosts(input.posts, now);
  const indexability = evaluateTagIndexability({
    description,
    publishedPostCount: visible.length,
  });
  const seoTitle = `${name} — Thẻ chủ đề`;
  const seoDescription = description || `Các bài viết được gắn thẻ ${name} trên Matcha @ News.`;

  return {
    kind: "tag",
    tag: { slug, name, description },
    ...buildPageBase({
      basePath: `/tag/${slug}`,
      heading: name,
      description,
      seoTitle,
      seoDescription,
      visible,
      page: options.page,
      indexability,
    }),
  };
}

function normalizeExpertise(values: readonly string[] | null | undefined): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const item = text(value);
    if (!item || seen.has(item)) continue;
    seen.add(item);
    result.push(item);
  }
  return result;
}

function normalizeSocialLinks(
  links: Readonly<Record<string, string | undefined>> | null | undefined,
): TaxonomySocialLink[] {
  if (!links || typeof links !== "object") return [];
  const seen = new Set<string>();
  const result: TaxonomySocialLink[] = [];
  for (const [key, label] of SOCIAL_LINKS) {
    const href = absoluteHttpUrl(links[key]);
    if (!href || seen.has(href)) continue;
    seen.add(href);
    result.push({ label, href });
  }
  return result;
}

function normalizeAvatar(
  raw: TaxonomyProfileRecord["avatar"],
  name: string,
): TaxonomyAuthorAvatar | undefined {
  if (!raw) return undefined;
  const src = safeHttpUrl(raw.url);
  const width =
    typeof raw.width === "number" && Number.isFinite(raw.width) ? Math.floor(raw.width) : 0;
  const height =
    typeof raw.height === "number" && Number.isFinite(raw.height) ? Math.floor(raw.height) : 0;
  if (!src || width <= 0 || height <= 0) return undefined;
  return { src, alt: text(raw.altText) || `Ảnh đại diện ${name}`, width, height };
}

export function buildAuthorPageData(
  input: TaxonomyAuthorBase,
  options: BuildTaxonomyPageOptions = {},
): AuthorPageData {
  const now = resolveNow(options.now);
  const slug = text(input.profile.slug);
  const name = text(input.profile.displayName) || "Tác giả";
  const bio = text(input.profile.bio);
  const expertise = normalizeExpertise(input.profile.expertise);
  const socialLinks = normalizeSocialLinks(input.profile.socialLinks);
  const avatar = normalizeAvatar(input.profile.avatar, name);
  const visible = visiblePosts(input.posts, now);
  const indexability = evaluateAuthorIndexability({
    bio,
    publishedPostCount: visible.length,
  });
  const author: TaxonomyAuthorProfile = {
    id: text(input.profile.id),
    slug,
    name,
    href: `/tac-gia/${slug}`,
    ...(bio ? { bio } : {}),
    expertise,
    socialLinks,
    ...(avatar ? { avatar } : {}),
  };
  const seoTitle = `${name} — Tác giả`;
  const seoDescription = bio || `Hồ sơ tác giả ${name} trên Matcha @ News.`;

  return {
    kind: "author",
    author,
    ...buildPageBase({
      basePath: author.href,
      heading: name,
      description: bio,
      seoTitle,
      seoDescription,
      visible,
      page: options.page,
      indexability,
    }),
  };
}

/**
 * Robots cho trang taxonomy: ngoài production luôn `noindex, nofollow`
 * (preview/staging); production theo quyết định indexability của nội dung.
 */
export function getTaxonomyRobots(
  decision: IndexabilityDecision,
  siteIndexable: boolean,
): TaxonomyRobots {
  if (!siteIndexable) {
    return { index: false, follow: false, robots: ROBOTS_NOINDEX_NOFOLLOW };
  }
  return { index: decision.index, follow: decision.follow, robots: decision.robots };
}
