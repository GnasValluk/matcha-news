/**
 * Truy vấn trang chủ (server-only) + cache ISR (P2-04).
 *
 * - `unstable_cache` gắn tag `home`, `posts`, `trending` để publish/update gọi
 *   `revalidateTag("home")`/`revalidateTag("posts")`; fallback 300 giây.
 * - Mọi query công khai chỉ lấy `published` + `public` + `published_at <= now()`;
 *   bài mẫu bị đánh dấu không index vẫn hiển thị bình thường.
 * - Thiếu env DB (CI build) hoặc DB lỗi → trả dữ liệu rỗng an toàn để trang vẫn
 *   dựng được khung + empty state thay vì làm sập build/500.
 */
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { getDb } from "@/db";
import { categories, media, posts, profiles } from "@/db/schema";
import { buildHomePageData, createEmptyHomeData } from "./model";
import type { HomePageData, HomePostRecord } from "./types";

export const HOME_REVALIDATE_SECONDS = 300;
export const HOME_CACHE_TAGS = ["home", "posts", "trending"] as const;

async function queryHomeData(): Promise<HomePageData> {
  const db = getDb();
  const publicFilter = and(
    eq(posts.status, "published"),
    eq(posts.visibility, "public"),
    sql`${posts.publishedAt} <= now()`,
  );

  const postRows: HomePostRecord[] = await db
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
      isFeatured: posts.isFeatured,
      featuredRank: posts.featuredRank,
      editorialRank: posts.editorialRank,
      isTrendEligible: posts.isTrendEligible,
      categorySlug: categories.slug,
      categoryName: categories.name,
      authorName: profiles.displayName,
      coverUrl: media.url,
      coverAlt: media.altText,
      coverCredit: media.credit,
    })
    .from(posts)
    .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
    .leftJoin(profiles, eq(posts.authorId, profiles.id))
    .leftJoin(media, and(eq(posts.coverMediaId, media.id), eq(media.status, "active")))
    .where(publicFilter)
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(60);

  const categoryRows = await db
    .select({
      id: categories.id,
      slug: categories.slug,
      name: categories.name,
      description: categories.description,
    })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.id));

  const countRows = await db
    .select({ categoryId: posts.primaryCategoryId, total: sql<number>`count(*)::int` })
    .from(posts)
    .where(publicFilter)
    .groupBy(posts.primaryCategoryId);

  const slugById = new Map(categoryRows.map((row) => [row.id, row.slug]));
  const categoryCounts: Record<string, number> = {};
  for (const row of countRows) {
    const slug = slugById.get(row.categoryId);
    if (slug) categoryCounts[slug] = Number(row.total) || 0;
  }

  return buildHomePageData({
    posts: postRows,
    categories: categoryRows,
    categoryCounts,
  });
}

const getCachedHomeData = unstable_cache(queryHomeData, ["home-page-data-v1"], {
  revalidate: HOME_REVALIDATE_SECONDS,
  tags: [...HOME_CACHE_TAGS],
});

export async function getHomePageData(): Promise<HomePageData> {
  try {
    return await getCachedHomeData();
  } catch (error) {
    // Chỉ log tên lỗi — không log chuỗi kết nối hay secret.
    const code = error instanceof Error ? error.name : "unknown";
    console.error(`[home] data source unavailable (${code}); serving safe empty state.`);
    return createEmptyHomeData();
  }
}
