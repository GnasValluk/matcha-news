/**
 * Truy vấn danh sách bài viết Studio + tuỳ chọn chuyên mục (P3-03, server-only).
 *
 * - Không cache dùng chung: mỗi phiên thấy phạm vi khác nhau (editor+ toàn tòa
 *   soạn, contributor/author chỉ bài của mình).
 * - Không N+1: danh sách chỉ tốn tối đa 4 truy vấn cố định chạy tuần tự trên
 *   pooler (`max_pipeline: 1`) — chuyên mục, tác giả (chỉ editor+), count và
 *   trang hiện tại join sẵn tên chuyên mục/tác giả; không truy vấn theo từng bài.
 * - Lỗi DB → fallback an toàn `{ ok: false }`, chỉ log tên lỗi, không lộ DSN.
 */
import { and, count, desc, eq, sql, type SQL, type SQLWrapper } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, posts, profiles } from "@/db/schema";
import { can, type AuthActor } from "@/features/auth/permissions";
import { buildPagination } from "@/lib/pagination";
import {
  buildStudioPostListData,
  createFailedStudioPostListData,
  resolveStudioPostScope,
  type StudioPostFilterAuthorRecord,
  type StudioPostFilterCategoryRecord,
} from "./posts-model";
import { isPostStatus, isPostVisibility } from "./status";
import {
  STUDIO_POSTS_PAGE_SIZE,
  type StudioNewPostOptions,
  type StudioPostListData,
  type StudioPostListParams,
  type StudioRecentPostRow,
} from "./types";

type StudioDb = ReturnType<typeof getDb>;

function logStudioError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[studio] ${scope} unavailable (${name}); using safe fallback.`);
}

/**
 * Chuẩn hoá tiếng Việt ngay trong SQL, khớp `normalizeSearchText` ở TS
 * (cùng biểu thức đang dùng ở `src/features/search/queries.ts`).
 */
function normalizedSql(column: SQLWrapper): SQL {
  return sql`btrim(regexp_replace(translate(regexp_replace(normalize(lower(coalesce(${column}, '')), NFD), '[\\u0300-\\u036f]', '', 'g'), 'đĐ', 'dd'), '[^a-z0-9]+', ' ', 'g'))`;
}

async function loadCategoryRecords(db: StudioDb): Promise<StudioPostFilterCategoryRecord[]> {
  return db
    .select({ id: categories.id, slug: categories.slug, name: categories.name })
    .from(categories)
    .orderBy(categories.sortOrder, categories.name);
}

async function loadAuthorRecords(db: StudioDb): Promise<StudioPostFilterAuthorRecord[]> {
  return db
    .selectDistinct({ id: profiles.id, slug: profiles.slug, name: profiles.displayName })
    .from(posts)
    .innerJoin(profiles, eq(posts.authorId, profiles.id))
    .orderBy(profiles.displayName, profiles.slug);
}

export async function listStudioPosts(
  actor: AuthActor,
  params: StudioPostListParams,
): Promise<StudioPostListData> {
  try {
    const db = getDb();
    const canEditAny = can(actor, "post:edit_any");

    // Tuần tự trên pooler: chuyên mục → tác giả (nếu editor+) → count → rows.
    const categoryRecords = await loadCategoryRecords(db);
    const authorRecords = canEditAny ? await loadAuthorRecords(db) : [];
    const scope = resolveStudioPostScope(
      actor,
      params,
      categoryRecords,
      authorRecords,
      canEditAny,
    );

    const conditions: SQL[] = [];
    if (scope.ownerId) conditions.push(eq(posts.authorId, scope.ownerId));
    if (scope.filters.status) conditions.push(eq(posts.status, scope.filters.status));
    if (scope.categoryId) conditions.push(eq(posts.primaryCategoryId, scope.categoryId));
    if (scope.authorId) conditions.push(eq(posts.authorId, scope.authorId));
    if (scope.searchTokens.length > 0) {
      const documentNorm = sql`concat_ws(' ', ${normalizedSql(posts.title)}, ${normalizedSql(posts.dek)}, ${normalizedSql(posts.slug)})`;
      for (const token of scope.searchTokens) {
        conditions.push(sql`${documentNorm} LIKE ${`%${token}%`}`);
      }
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const countQuery = db.select({ total: count() }).from(posts);
    const countRows = where ? await countQuery.where(where) : await countQuery;
    const rawTotal = countRows[0]?.total;
    const totalNumber = typeof rawTotal === "number" ? rawTotal : Number(rawTotal ?? 0);
    const total = Number.isFinite(totalNumber) && totalNumber > 0 ? Math.trunc(totalNumber) : 0;
    const meta = buildPagination(total, {
      page: params.page,
      pageSize: STUDIO_POSTS_PAGE_SIZE,
    });

    if (total === 0) {
      return buildStudioPostListData({
        actor,
        meta,
        rows: [],
        scope,
        categories: categoryRecords,
        authors: authorRecords,
      });
    }

    const rowsQuery = db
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
    const filteredRows = where ? rowsQuery.where(where) : rowsQuery;
    const rawRows = await filteredRows
      .orderBy(desc(posts.updatedAt), desc(posts.id))
      .limit(meta.limit)
      .offset(meta.offset);

    const rows: StudioRecentPostRow[] = [];
    for (const row of rawRows) {
      if (!isPostStatus(row.status) || !isPostVisibility(row.visibility)) continue;
      rows.push({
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

    return buildStudioPostListData({
      actor,
      meta,
      rows,
      scope,
      categories: categoryRecords,
      authors: authorRecords,
    });
  } catch (error) {
    logStudioError("post list", error);
    return createFailedStudioPostListData(actor, params);
  }
}

/** Chuyên mục thật cho form tạo bài mới; lỗi DB → `ok: false` thay vì danh sách giả. */
export async function getStudioNewPostOptions(): Promise<StudioNewPostOptions> {
  try {
    const db = getDb();
    const rows = await loadCategoryRecords(db);
    return {
      ok: true,
      categories: rows.map((row) => ({ id: row.id, name: row.name, slug: row.slug })),
    };
  } catch (error) {
    logStudioError("new post options", error);
    return { ok: false, categories: [] };
  }
}
