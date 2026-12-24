/**
 * Hàm thuần dựng dữ liệu trang chủ từ các dòng DB đã join (P2-04).
 * Không đọc DB/Next API để unit test kiểm được mọi nhánh chọn bài + fallback.
 *
 * Luật chọn:
 * - Chỉ bài `published` + `public` + `published_at <= now`.
 * - Hero: `is_featured` + `featured_rank` thấp nhất; fallback bài mới nhất.
 * - "Matcha chọn": `editorial_rank` thấp nhất (bỏ hero) → tối đa 2 note.
 * - "Bài mới": mới nhất, bỏ hero + note → tối đa 4 thẻ.
 * - Trending rail: chưa có snapshot ẩn danh (P2-08) → tạm dùng tối đa 5 bài
 *   `editorial_rank` cho cả ba khung, đánh dấu `isFallback = true` để UI ghi rõ.
 */
import { getCurrentDate, parseDateOrNull, toUtcIsoString } from "@/lib/date";
import { buildTrendingPageData } from "@/features/trending/model";
import {
  ILLUSTRATION_COVERS,
  ILLUSTRATION_SECTION_KITS,
  ILLUSTRATION_SPOTS,
} from "@/lib/illustrations";
import { SITE_SECTIONS } from "@/lib/site";
import type {
  HomeCardPost,
  HomeCategoryRecord,
  HomeDataInput,
  HomePageData,
  HomePostRecord,
  HomeTopic,
  HomeTrendingRange,
} from "./types";

export const HOME_PICKS_LIMIT = 2;
export const HOME_LATEST_LIMIT = 4;
export const HOME_TRENDING_LIMIT = 5;
export const HOME_HERO_TRENDING_LIMIT = 3;

const TRENDING_RANGES: readonly HomeTrendingRange[] = ["24h", "7d", "30d"];

interface VisiblePost extends HomePostRecord {
  published: Date;
  publishedIso: string;
}

function toVisiblePost(row: HomePostRecord, now: Date): VisiblePost | null {
  if (row.status !== "published" || row.visibility !== "public") return null;
  if (row.publishedAt === null || row.publishedAt === undefined) return null;
  const published = parseDateOrNull(row.publishedAt);
  if (!published) return null;
  if (published.getTime() > now.getTime()) return null;
  return { ...row, published, publishedIso: toUtcIsoString(published) };
}

function toHomeCard(row: VisiblePost): HomeCardPost {
  const coverUrl = row.coverUrl?.trim();
  const coverAlt = row.coverAlt?.trim();
  const coverCredit = row.coverCredit?.trim();
  const image = coverUrl
    ? {
        src: coverUrl,
        alt: coverAlt || row.title,
        ...(coverCredit ? { credit: coverCredit } : {}),
      }
    : undefined;
  const author = row.authorName?.trim();
  const excerpt = row.dek.trim() || row.excerpt.trim();
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt,
    href: `/bai-viet/${row.slug}`,
    category: { name: row.categoryName, href: `/chu-de/${row.categorySlug}` },
    ...(author ? { author } : {}),
    publishedAt: row.publishedIso,
    readingMinutes: row.readingMinutes,
    ...(image ? { image } : {}),
  };
}

const byPublishedDesc = (a: VisiblePost, b: VisiblePost): number =>
  b.published.getTime() - a.published.getTime() || a.id.localeCompare(b.id);

const byRankAsc = (a: VisiblePost, b: VisiblePost): number =>
  (a.featuredRank ?? Number.MAX_SAFE_INTEGER) - (b.featuredRank ?? Number.MAX_SAFE_INTEGER) ||
  byPublishedDesc(a, b);

const byEditorialRankAsc = (a: VisiblePost, b: VisiblePost): number =>
  (a.editorialRank ?? Number.MAX_SAFE_INTEGER) - (b.editorialRank ?? Number.MAX_SAFE_INTEGER) ||
  byPublishedDesc(a, b);

function buildTopics(
  categories: readonly HomeCategoryRecord[],
  categoryCounts: Readonly<Record<string, number>>,
): HomeTopic[] {
  const bySlug = new Map(categories.map((category) => [category.slug, category]));
  const topics: HomeTopic[] = [];
  for (const section of SITE_SECTIONS) {
    const spot = ILLUSTRATION_SPOTS.find((item) => item.slug === section.slug);
    if (!spot) continue;
    const kit = ILLUSTRATION_SECTION_KITS.find((item) => item.slug === section.slug);
    const cover = kit
      ? ILLUSTRATION_COVERS.find((item) => item.id === kit.suggestedCover)
      : undefined;
    if (!cover) continue;
    const dbCategory = bySlug.get(section.slug);
    const count = categoryCounts[section.slug];
    topics.push({
      slug: section.slug,
      name: dbCategory?.name.trim() || section.name,
      description: dbCategory?.description?.trim() || section.description,
      href: section.href,
      postCount:
        typeof count === "number" && Number.isFinite(count) && count > 0 ? Math.floor(count) : 0,
      spot: { src: spot.src, alt: spot.alt },
    });
  }
  return topics;
}

export function buildHomePageData(
  input: HomeDataInput,
  options: { now?: Date | string } = {},
): HomePageData {
  const requestedNow = options.now ?? getCurrentDate();
  const now = parseDateOrNull(requestedNow) ?? getCurrentDate();

  const visible = input.posts
    .map((row) => toVisiblePost(row, now))
    .filter((row): row is VisiblePost => row !== null);

  const byPublished = [...visible].sort(byPublishedDesc);

  const featured = visible
    .filter((row) => row.isFeatured && typeof row.featuredRank === "number")
    .sort(byRankAsc);
  const heroRow = featured[0] ?? byPublished[0] ?? null;
  const hero = heroRow ? toHomeCard(heroRow) : null;

  const editorialRanked = visible
    .filter((row) => typeof row.editorialRank === "number")
    .sort(byEditorialRankAsc);

  const editorialPicks = editorialRanked
    .filter((row) => row.id !== heroRow?.id)
    .slice(0, HOME_PICKS_LIMIT)
    .map(toHomeCard);
  const noteIds = new Set(editorialPicks.map((post) => post.id));

  const latest = byPublished
    .filter((row) => row.id !== heroRow?.id && !noteIds.has(row.id))
    .slice(0, HOME_LATEST_LIMIT)
    .map(toHomeCard);

  const visibleById = new Map(visible.map((row) => [row.id, row]));
  const trendingData = buildTrendingPageData(
    {
      posts: visible.map((row) => ({
        id: row.id,
        slug: row.slug,
        title: row.title,
        dek: row.dek,
        excerpt: row.excerpt,
        status: row.status,
        visibility: row.visibility,
        publishedAt: row.publishedAt,
        readingMinutes: row.readingMinutes,
        editorialRank: row.editorialRank,
        isTrendEligible: row.isTrendEligible === true,
        categorySlug: row.categorySlug,
        categoryName: row.categoryName,
        authorName: row.authorName,
      })),
      snapshots: input.trendingSnapshots,
    },
    { now, limit: HOME_TRENDING_LIMIT },
  );
  const ranges = Object.fromEntries(
    TRENDING_RANGES.map((range) => {
      const cards = trendingData.ranges[range].items.flatMap((item) => {
        const source = visibleById.get(item.id);
        if (!source) return [];
        const card = toHomeCard(source);
        return [item.delta !== undefined ? { ...card, delta: item.delta } : card];
      });
      return [range, cards];
    }),
  ) as Record<HomeTrendingRange, HomeCardPost[]>;
  const trendingFallback = TRENDING_RANGES.some((range) => trendingData.ranges[range].isFallback);

  return {
    hero,
    editorialPicks,
    latest,
    trending: {
      isFallback: trendingFallback,
      ...(trendingData.hasLiveRanking && trendingData.ranges["7d"].updatedAt
        ? { updatedAt: trendingData.ranges["7d"].updatedAt }
        : {}),
      ranges,
    },
    topics: buildTopics(input.categories, input.categoryCounts),
    dataAvailable: true,
  };
}

/** Dữ liệu rỗng an toàn (CI thiếu env DB, DB lỗi hoặc chưa có bài) — không ném lỗi. */
export function createEmptyHomeData(): HomePageData {
  const ranges = Object.fromEntries(
    TRENDING_RANGES.map((range) => [range, [] as HomeCardPost[]]),
  ) as Record<HomeTrendingRange, HomeCardPost[]>;
  return {
    hero: null,
    editorialPicks: [],
    latest: [],
    trending: { isFallback: true, ranges },
    topics: buildTopics([], {}),
    dataAvailable: false,
  };
}
