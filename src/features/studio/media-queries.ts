/**
 * Truy vấn thư viện media Studio (P3-05, server-only).
 *
 * - Không cache dùng chung: mỗi phiên có phạm vi quyền khác nhau.
 * - `media:view`: author trở lên thấy toàn bộ thư viện; contributor chỉ thấy
 *   media do chính mình tải lên (luôn kẹp `uploader_id = actor.id` ở SQL).
 * - Tối đa 2 truy vấn cố định (count + rows join `profiles.displayName`), chạy
 *   tuần tự trên pooler; không N+1.
 * - Lỗi DB → `{ ok: false }` an toàn, chỉ log tên lỗi, không lộ DSN.
 */
import { and, count, desc, eq, sql, type SQL, type SQLWrapper } from "drizzle-orm";
import { getDb } from "@/db";
import { media, profiles } from "@/db/schema";
import { can, type AuthActor } from "@/features/auth/permissions";
import { formatDateTime, parseDateOrNull, toSiteIsoString } from "@/lib/date";
import { buildPagination, type PaginationMeta } from "@/lib/pagination";
import { normalizeSearchText } from "@/lib/search/normalize";
import {
  STUDIO_MEDIA_PAGE_SIZE,
  type StudioMediaItem,
  type StudioMediaListData,
  type StudioMediaListFilters,
  type StudioMediaListParams,
  type StudioMediaStatus,
} from "./types";

const MAX_SEARCH_TOKENS = 5;

function logStudioError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[studio] ${scope} unavailable (${name}); using safe fallback.`);
}

/** Chuẩn hoá tiếng Việt trong SQL, khớp `normalizeSearchText` ở TS. */
function normalizedSql(column: SQLWrapper): SQL {
  return sql`btrim(regexp_replace(translate(regexp_replace(normalize(lower(coalesce(${column}, '')), NFD), '[\\u0300-\\u036f]', '', 'g'), 'đĐ', 'dd'), '[^a-z0-9]+', ' ', 'g'))`;
}

function mediaSearchTokens(q: string): string[] {
  const normalized = normalizeSearchText(q);
  if (!normalized) return [];
  return normalized.split(" ").filter(Boolean).slice(0, MAX_SEARCH_TOKENS);
}

function asPositiveInt(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : fallback;
}

function normalizeStatus(value: unknown): StudioMediaStatus {
  return value === "archived" ? "archived" : "active";
}

interface MediaRow {
  id: string;
  url: string;
  storagePath: string;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
  altText: string | null;
  caption: string | null;
  credit: string | null;
  blurDataUrl: string | null;
  status: unknown;
  createdAt: Date | string;
  uploaderId: string;
  uploaderName: string | null;
}

function mapMediaRow(actor: AuthActor, row: MediaRow): StudioMediaItem {
  const createdAt = parseDateOrNull(row.createdAt);
  const canManageAny = can(actor, "media:manage_any");
  return {
    id: row.id,
    url: row.url,
    storagePath: row.storagePath,
    width: asPositiveInt(row.width, 1),
    height: asPositiveInt(row.height, 1),
    sizeBytes: asPositiveInt(row.sizeBytes, 1),
    mimeType: row.mimeType,
    altText: row.altText ?? "",
    caption: row.caption ?? "",
    credit: row.credit ?? "",
    blurDataUrl: row.blurDataUrl ?? null,
    status: normalizeStatus(row.status),
    createdAtLabel: createdAt ? formatDateTime(createdAt) : "—",
    createdAtIso: createdAt ? toSiteIsoString(createdAt) : "",
    uploaderId: row.uploaderId,
    uploaderName: row.uploaderName ?? null,
    canManage: canManageAny || row.uploaderId === actor.id,
  };
}

function listData(input: {
  ok: boolean;
  actor: AuthActor;
  params: StudioMediaListParams;
  items: readonly StudioMediaItem[];
  meta: PaginationMeta;
}): StudioMediaListData {
  const filters: StudioMediaListFilters = {
    status: input.params.status === "archived" ? "archived" : "active",
    q: input.params.q,
  };
  return {
    ok: input.ok,
    items: input.items,
    meta: input.meta,
    filters,
    canViewAll: can(input.actor, "media:view"),
    canUpload: can(input.actor, "media:upload"),
  };
}

function emptyMeta(params: StudioMediaListParams): PaginationMeta {
  return buildPagination(0, { page: params.page, pageSize: STUDIO_MEDIA_PAGE_SIZE });
}

export async function listStudioMedia(
  actor: AuthActor,
  params: StudioMediaListParams,
): Promise<StudioMediaListData> {
  const canViewAll = can(actor, "media:view");
  const canViewOwn = can(actor, "media:view", { ownerId: actor.id });
  if (!canViewAll && !canViewOwn) {
    return listData({ ok: true, actor, params, items: [], meta: emptyMeta(params) });
  }

  try {
    const db = getDb();
    const conditions: SQL[] = [eq(media.status, normalizeStatus(params.status))];
    if (!canViewAll) conditions.push(eq(media.uploaderId, actor.id));

    const tokens = mediaSearchTokens(params.q);
    if (tokens.length > 0) {
      const documentNorm = sql`concat_ws(' ', ${normalizedSql(media.altText)}, ${normalizedSql(media.caption)}, ${normalizedSql(media.credit)})`;
      for (const token of tokens) {
        conditions.push(sql`${documentNorm} LIKE ${`%${token}%`}`);
      }
    }
    const where = and(...conditions);

    const countRows = await db.select({ total: count() }).from(media).where(where);
    const rawTotal = countRows[0]?.total;
    const totalNumber = typeof rawTotal === "number" ? rawTotal : Number(rawTotal ?? 0);
    const total = Number.isFinite(totalNumber) && totalNumber > 0 ? Math.trunc(totalNumber) : 0;
    const meta = buildPagination(total, {
      page: params.page,
      pageSize: STUDIO_MEDIA_PAGE_SIZE,
    });
    if (total === 0) {
      return listData({ ok: true, actor, params, items: [], meta });
    }

    const rows = await db
      .select({
        id: media.id,
        url: media.url,
        storagePath: media.storagePath,
        width: media.width,
        height: media.height,
        sizeBytes: media.sizeBytes,
        mimeType: media.mimeType,
        altText: media.altText,
        caption: media.caption,
        credit: media.credit,
        blurDataUrl: media.blurDataUrl,
        status: media.status,
        createdAt: media.createdAt,
        uploaderId: media.uploaderId,
        uploaderName: profiles.displayName,
      })
      .from(media)
      .leftJoin(profiles, eq(media.uploaderId, profiles.id))
      .where(where)
      .orderBy(desc(media.createdAt), desc(media.id))
      .limit(meta.limit)
      .offset(meta.offset);

    const items = rows.map((row) => mapMediaRow(actor, row));
    return listData({ ok: true, actor, params, items, meta });
  } catch (error) {
    logStudioError("media library", error);
    return listData({ ok: false, actor, params, items: [], meta: emptyMeta(params) });
  }
}
