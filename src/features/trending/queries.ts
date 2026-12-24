/**
 * Truy vấn `/xu-huong` (server-only) + cache ISR (P2-08).
 *
 * - `unstable_cache` gắn tag `trending`, `posts`, fallback revalidate 600s
 *   (docs/03-ARCHITECTURE.md bảng routes).
 * - Mọi query công khai chỉ lấy `published` + `public` + `published_at <= now()`;
 *   bài mẫu bị đánh dấu không index vẫn hiển thị bình thường.
 * - Snapshot lấy qua `snapshot-source.ts` (P2-08 trả rỗng → fallback biên tập;
 *   P4 cắm truy vấn `trending_snapshots` vào đó). Thiếu env/DB hoặc nguồn lỗi
 *   đều trả dữ liệu rỗng an toàn để trang vẫn dựng khung + empty state Matchi.
 */
import { and, desc, eq, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { getDb } from "@/db";
import { categories, posts, profiles } from "@/db/schema";
import { buildTrendingPageData, createEmptyTrendingPageData } from "./model";
import { EMPTY_TRENDING_SNAPSHOTS, loadTrendingSnapshots } from "./snapshot-source";
import type { TrendingPageData, TrendingPostRecord } from "./types";

export const TRENDING_REVALIDATE_SECONDS = 600;
export const TRENDING_CACHE_TAGS = ["trending", "posts"] as const;

async function queryTrendingData(): Promise<TrendingPageData> {
  const db = getDb();
  const publicFilter = and(
    eq(posts.status, "published"),
    eq(posts.visibility, "public"),
    sql`${posts.publishedAt} <= now()`,
  );

  const rows: TrendingPostRecord[] = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      dek: posts.dek,
      excerpt: posts.excerpt,
      status: posts.status,
      visibility: posts.visibility,
      publishedAt: posts.publishedAt,
      readingMinutes: posts.readingMinutes,
      editorialRank: posts.editorialRank,
      isTrendEligible: posts.isTrendEligible,
      categorySlug: categories.slug,
      categoryName: categories.name,
      authorName: profiles.displayName,
    })
    .from(posts)
    .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
    .leftJoin(profiles, eq(posts.authorId, profiles.id))
    .where(publicFilter)
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(60);

  let snapshots = EMPTY_TRENDING_SNAPSHOTS;
  try {
    snapshots = await loadTrendingSnapshots();
  } catch (error) {
    // Chỉ log tên lỗi — không log chuỗi kết nối hay secret.
    const code = error instanceof Error ? error.name : "unknown";
    console.error(`[trending] snapshot source unavailable (${code}); using editorial fallback.`);
    return buildTrendingPageData({ posts: rows, snapshots: EMPTY_TRENDING_SNAPSHOTS });
  }

  return buildTrendingPageData({ posts: rows, snapshots });
}

const getCachedTrendingData = unstable_cache(queryTrendingData, ["trending-page-data-v1"], {
  revalidate: TRENDING_REVALIDATE_SECONDS,
  tags: [...TRENDING_CACHE_TAGS],
});

export async function getTrendingPageData(): Promise<TrendingPageData> {
  try {
    return await getCachedTrendingData();
  } catch (error) {
    const code = error instanceof Error ? error.name : "unknown";
    console.error(`[trending] data source unavailable (${code}); serving safe empty state.`);
    return createEmptyTrendingPageData();
  }
}
