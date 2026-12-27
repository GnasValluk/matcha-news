/**
 * Truy vấn dữ liệu Studio dashboard (server-only — P3-02).
 *
 * - Không cache: route `/studio` là `force-dynamic` theo phiên; số liệu bài
 *   phụ thuộc quyền từng người nên không dùng cache dùng chung.
 * - Phạm vi: biên tập viên trở lên (`post:edit_any`) thấy toàn tòa soạn;
 *   cộng tác viên/tác giả chỉ thấy bài có `author_id` = chính họ.
 * - Hai truy vấn chạy tuần tự (pooler `max_pipeline: 1`); lỗi DB → fallback
 *   an toàn `{ ok: false }`, chỉ log tên lỗi, không lộ chuỗi kết nối.
 */
import { count, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, posts, profiles, siteSettings } from "@/db/schema";
import { can, type AuthActor, type PostStatus } from "@/features/auth/permissions";
import { createFailedStudioPostSummary, normalizeStudioAnnouncement } from "./model";
import { isPostStatus, isPostVisibility } from "./status";
import type { StudioAnnouncement, StudioPostSummary, StudioRecentPostRow } from "./types";

export const STUDIO_RECENT_POSTS_LIMIT = 8;

function logStudioError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[studio] ${scope} unavailable (${name}); using safe fallback.`);
}

async function queryStudioPostSummary(actor: AuthActor): Promise<StudioPostSummary> {
  const db = getDb();
  const ownerFilter = can(actor, "post:edit_any") ? undefined : eq(posts.authorId, actor.id);

  const countRows = ownerFilter
    ? await db
        .select({ status: posts.status, total: count() })
        .from(posts)
        .where(ownerFilter)
        .groupBy(posts.status)
    : await db
        .select({ status: posts.status, total: count() })
        .from(posts)
        .groupBy(posts.status);

  const counts: Partial<Record<PostStatus, number>> = {};
  let totalPosts = 0;
  for (const row of countRows) {
    if (!isPostStatus(row.status)) continue;
    const total = typeof row.total === "number" ? row.total : Number(row.total);
    if (!Number.isFinite(total) || total < 0) continue;
    counts[row.status] = (counts[row.status] ?? 0) + total;
    totalPosts += total;
  }

  const recentQuery = db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      status: posts.status,
      visibility: posts.visibility,
      noindex: posts.noindex,
      authorId: posts.authorId,
      authorName: profiles.displayName,
      categoryName: categories.name,
      updatedAt: posts.updatedAt,
    })
    .from(posts)
    .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
    .leftJoin(profiles, eq(posts.authorId, profiles.id));
  const rawRecent = ownerFilter
    ? await recentQuery
        .where(ownerFilter)
        .orderBy(desc(posts.updatedAt), desc(posts.id))
        .limit(STUDIO_RECENT_POSTS_LIMIT)
    : await recentQuery.orderBy(desc(posts.updatedAt), desc(posts.id)).limit(STUDIO_RECENT_POSTS_LIMIT);

  const recent: StudioRecentPostRow[] = [];
  for (const row of rawRecent) {
    if (!isPostStatus(row.status) || !isPostVisibility(row.visibility)) continue;
    recent.push({
      id: row.id,
      slug: row.slug,
      title: row.title,
      status: row.status,
      visibility: row.visibility,
      noindex: row.noindex,
      authorId: row.authorId,
      authorName: row.authorName ?? null,
      categoryName: row.categoryName ?? null,
      updatedAt: row.updatedAt,
    });
  }

  return { ok: true, counts, recent, totalPosts };
}

/** Tóm tắt bài viết trong phạm vi quyền; lỗi DB → `{ ok: false }` để UI hiện "—". */
export async function getStudioPostSummary(actor: AuthActor): Promise<StudioPostSummary> {
  try {
    return await queryStudioPostSummary(actor);
  } catch (error) {
    logStudioError("post summary", error);
    return createFailedStudioPostSummary();
  }
}

/** Thông báo từ `site_settings.announcement`; lỗi DB thiếu bảng → `null`. */
export async function getStudioAnnouncement(): Promise<StudioAnnouncement | null> {
  try {
    const db = getDb();
    const rows = await db
      .select({ announcement: siteSettings.announcement })
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
      .limit(1);
    return normalizeStudioAnnouncement(rows[0]?.announcement);
  } catch (error) {
    logStudioError("announcement", error);
    return null;
  }
}
