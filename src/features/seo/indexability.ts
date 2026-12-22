/**
 * Quy tắc indexability theo `docs/04-SEO-TRENDING.md` §1.1–1.3 (P2-06).
 *
 * - Category: có mô tả riêng + ≥ 2 bài published.
 * - Tag: có mô tả riêng + ≥ 3 bài published.
 * - Author: có bio + ≥ 1 bài published.
 * - Khu vực studio/auth/preview/API: `noindex, nofollow`.
 * - Tìm kiếm, `/lab`: `noindex, follow`.
 *
 * Các hàm thuần nhận dữ liệu đã đếm sẵn — không đọc DB — để trang, sitemap và
 * metadata dùng chung một nguồn quyết định.
 */
export const ROBOTS_INDEX =
  "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

export const ROBOTS_NOINDEX_FOLLOW = "noindex, follow";
export const ROBOTS_NOINDEX_NOFOLLOW = "noindex, nofollow";

export const CATEGORY_MIN_PUBLISHED_POSTS = 2;
export const TAG_MIN_PUBLISHED_POSTS = 3;
export const AUTHOR_MIN_PUBLISHED_POSTS = 1;

export type IndexabilityReason =
  | "indexable"
  | "missing-description"
  | "missing-bio"
  | "insufficient-posts"
  | "utility-page"
  | "private-or-preview";

export interface IndexabilityDecision {
  /** Cho phép công cụ tìm kiếm lập chỉ mục trang. */
  index: boolean;
  /** Cho phép theo liên kết trên trang. */
  follow: boolean;
  /** Trang có được đưa vào sitemap hay không. */
  sitemap: boolean;
  /** Giá trị thẻ `<meta name="robots">` (hoặc header `X-Robots-Tag`). */
  robots: string;
  /** Lý do đầu tiên khiến trang không được index; `"indexable"` khi được index. */
  reason: IndexabilityReason;
  /** Toàn bộ lý do không đạt (rỗng khi được index). */
  reasons: readonly IndexabilityReason[];
}

export interface TaxonomyIndexabilityInput {
  description?: string | null;
  publishedPostCount: number;
}

export interface AuthorIndexabilityInput {
  bio?: string | null;
  publishedPostCount: number;
}

function countPublishedPosts(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

function hasText(value: string | null | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

function decision(
  reasons: IndexabilityReason[],
  options: { follow: boolean } = { follow: true },
): IndexabilityDecision {
  const index = reasons.length === 0;
  const follow = index ? true : options.follow;
  const robots = index ? ROBOTS_INDEX : follow ? ROBOTS_NOINDEX_FOLLOW : ROBOTS_NOINDEX_NOFOLLOW;
  return {
    index,
    follow,
    sitemap: index,
    robots,
    reason: reasons[0] ?? "indexable",
    reasons,
  };
}

function evaluateTaxonomy(
  input: TaxonomyIndexabilityInput,
  minPublishedPosts: number,
  missingTextReason: IndexabilityReason,
): IndexabilityDecision {
  const reasons: IndexabilityReason[] = [];
  if (!hasText(input.description)) reasons.push(missingTextReason);
  if (countPublishedPosts(input.publishedPostCount) < minPublishedPosts) {
    reasons.push("insufficient-posts");
  }
  return decision(reasons);
}

/** Category chỉ được index khi có mô tả riêng và đủ bài published. */
export function evaluateCategoryIndexability(
  input: TaxonomyIndexabilityInput,
): IndexabilityDecision {
  return evaluateTaxonomy(input, CATEGORY_MIN_PUBLISHED_POSTS, "missing-description");
}

/** Tag chỉ được index khi có mô tả riêng và đủ bài published. */
export function evaluateTagIndexability(input: TaxonomyIndexabilityInput): IndexabilityDecision {
  return evaluateTaxonomy(input, TAG_MIN_PUBLISHED_POSTS, "missing-description");
}

/** Trang tác giả chỉ được index khi có bio và ít nhất một bài published. */
export function evaluateAuthorIndexability(input: AuthorIndexabilityInput): IndexabilityDecision {
  const reasons: IndexabilityReason[] = [];
  if (!hasText(input.bio)) reasons.push("missing-bio");
  if (countPublishedPosts(input.publishedPostCount) < AUTHOR_MIN_PUBLISHED_POSTS) {
    reasons.push("insufficient-posts");
  }
  return decision(reasons);
}

/** Trang dùng chung luôn `noindex, follow` và không vào sitemap. */
export function utilityPageDecision(): IndexabilityDecision {
  return decision(["utility-page"], { follow: true });
}

/** Studio, đăng nhập/đăng ký, preview, API: `noindex, nofollow`. */
export function privateAreaDecision(): IndexabilityDecision {
  return decision(["private-or-preview"], { follow: false });
}

export interface SpecialRouteContext {
  /** Trang preview dùng token (kể cả khi nằm ngoài `/preview`). */
  isPreview?: boolean;
}

/**
 * Quyết định cho các nhóm route đặc biệt; trả `null` với route thường để nơi
 * gọi áp dụng quy tắc nội dung (bài viết, category, tag, author…).
 */
export function routeIndexability(
  pathname: string,
  context: SpecialRouteContext = {},
): IndexabilityDecision | null {
  if (context.isPreview) return privateAreaDecision();

  const path = `/${pathname.split(/[?#]/, 1)[0]?.replace(/^\/+|\/+$/g, "") ?? ""}`;
  const inArea = (prefix: string): boolean => path === prefix || path.startsWith(`${prefix}/`);

  if (
    inArea("/studio") ||
    inArea("/dang-nhap") ||
    inArea("/dang-ky") ||
    inArea("/preview") ||
    inArea("/api")
  ) {
    return privateAreaDecision();
  }
  if (inArea("/tim-kiem") || inArea("/lab")) {
    return utilityPageDecision();
  }
  return null;
}
