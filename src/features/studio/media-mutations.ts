/**
 * Ghi dữ liệu thư viện media Studio (P3-05, server-only).
 *
 * - Tạo bản ghi sau khi Route Handler đã xác thực ảnh + upload lên Storage;
 *   luôn gắn `uploaderId = actor.id`, `status = "active"`, không nhận quyền từ client.
 * - Sửa metadata / lưu trữ (xoá mềm): chỉ chủ ảnh hoặc editor+ (`media:manage_any`).
 * - Trước khi lưu trữ luôn tra tham chiếu thật: cover/OG bài viết, ảnh đại diện
 *   hồ sơ, ảnh bìa chuyên mục, ảnh trong `content_json` của bài và `snapshot_json`
 *   của phiên bản cũ. Có tham chiếu thì chỉ chuyển `status = "archived"`, tuyệt
 *   đối không xoá cứng.
 * - Lỗi DB → kết quả an toàn, chỉ log tên lỗi, không lộ DSN.
 */
import { eq, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, media, postRevisions, posts, profiles } from "@/db/schema";
import { can, type AuthActor } from "@/features/auth/permissions";
import { formatDateTime, getCurrentDate, parseDateOrNull, toSiteIsoString } from "@/lib/date";
import type { StudioMediaItem, StudioMediaReference } from "./types";

const MAX_REFERENCES_PER_KIND = 20;

export interface CreateMediaRecordInput {
  storagePath: string;
  url: string;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
  altText: string;
  caption: string;
  credit: string;
  blurDataUrl: string | null;
}

export type CreateMediaRecordResult =
  | { ok: true; media: StudioMediaItem }
  | { ok: false; error: "forbidden" | "db_error" };

export interface UpdateMediaMetadataInput {
  mediaId: string;
  altText: string;
  caption: string;
  credit: string;
}

export type UpdateMediaMetadataResult =
  | { ok: true }
  | { ok: false; error: "forbidden" | "not_found" | "db_error" };

export type ArchiveMediaResult =
  | {
      ok: true;
      alreadyArchived: boolean;
      inUse: boolean;
      references: readonly StudioMediaReference[];
    }
  | { ok: false; error: "forbidden" | "not_found" | "db_error" };

type StudioDb = ReturnType<typeof getDb>;

function logMutationError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[studio] ${scope} failed (${name}); returning safe error.`);
}

/** Chủ ảnh (contributor/author/editor/admin) hoặc editor+ được quản lý ảnh của người khác. */
export function canManageStudioMedia(actor: AuthActor, uploaderId: string): boolean {
  if (can(actor, "media:manage_any")) return true;
  return uploaderId === actor.id && can(actor, "media:upload");
}

export async function createMediaRecord(
  actor: AuthActor,
  input: CreateMediaRecordInput,
): Promise<CreateMediaRecordResult> {
  if (!can(actor, "media:upload")) return { ok: false, error: "forbidden" };

  try {
    const db = getDb();
    const now = getCurrentDate();
    const rows = await db
      .insert(media)
      .values({
        uploaderId: actor.id,
        storagePath: input.storagePath,
        url: input.url,
        width: input.width,
        height: input.height,
        sizeBytes: input.sizeBytes,
        mimeType: input.mimeType,
        altText: input.altText,
        caption: input.caption || null,
        credit: input.credit || null,
        blurDataUrl: input.blurDataUrl,
        status: "active",
        createdAt: now,
      })
      .returning({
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
      });
    const row = rows[0];
    if (!row) return { ok: false, error: "db_error" };
    const createdAt = parseDateOrNull(row.createdAt) ?? now;
    return {
      ok: true,
      media: {
        id: row.id,
        url: row.url,
        storagePath: row.storagePath,
        width: row.width,
        height: row.height,
        sizeBytes: row.sizeBytes,
        mimeType: row.mimeType,
        altText: row.altText ?? "",
        caption: row.caption ?? "",
        credit: row.credit ?? "",
        blurDataUrl: row.blurDataUrl ?? null,
        status: row.status === "archived" ? "archived" : "active",
        createdAtLabel: formatDateTime(createdAt),
        createdAtIso: toSiteIsoString(createdAt),
        uploaderId: actor.id,
        uploaderName: null,
        canManage: true,
      },
    };
  } catch (error) {
    logMutationError("media create", error);
    return { ok: false, error: "db_error" };
  }
}

export async function updateMediaMetadata(
  actor: AuthActor,
  input: UpdateMediaMetadataInput,
): Promise<UpdateMediaMetadataResult> {
  try {
    const db = getDb();
    const existingRows = await db
      .select({ id: media.id, uploaderId: media.uploaderId })
      .from(media)
      .where(eq(media.id, input.mediaId))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return { ok: false, error: "not_found" };
    if (!canManageStudioMedia(actor, existing.uploaderId)) {
      return { ok: false, error: "forbidden" };
    }

    await db
      .update(media)
      .set({
        altText: input.altText,
        caption: input.caption || null,
        credit: input.credit || null,
      })
      .where(eq(media.id, input.mediaId));
    return { ok: true };
  } catch (error) {
    logMutationError("media metadata update", error);
    return { ok: false, error: "db_error" };
  }
}

/**
 * Tra mọi nơi đang tham chiếu ảnh: cover/OG bài viết, ảnh bìa chuyên mục,
 * ảnh đại diện hồ sơ, ảnh trong nội dung bài và phiên bản cũ. Chạy tuần tự
 * tối đa 4 truy vấn cố định; giới hạn mỗi loại để thông báo gọn.
 */
async function findMediaReferences(
  db: StudioDb,
  mediaId: string,
  url: string,
): Promise<StudioMediaReference[]> {
  const references: StudioMediaReference[] = [];
  const urlPattern = `%${url}%`;

  const postRows = await db
    .select({ id: posts.id, title: posts.title })
    .from(posts)
    .where(
      or(
        eq(posts.coverMediaId, mediaId),
        eq(posts.ogMediaId, mediaId),
        sql`${posts.contentJson}::text LIKE ${urlPattern}`,
      ),
    )
    .limit(MAX_REFERENCES_PER_KIND);
  for (const row of postRows) {
    references.push({ kind: "post", label: `Bài viết “${row.title}”` });
  }

  const categoryRows = await db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(eq(categories.coverMediaId, mediaId))
    .limit(MAX_REFERENCES_PER_KIND);
  for (const row of categoryRows) {
    references.push({ kind: "category", label: `Chuyên mục “${row.name}”` });
  }

  const profileRows = await db
    .select({ id: profiles.id, displayName: profiles.displayName })
    .from(profiles)
    .where(eq(profiles.avatarMediaId, mediaId))
    .limit(MAX_REFERENCES_PER_KIND);
  for (const row of profileRows) {
    references.push({ kind: "avatar", label: `Ảnh đại diện của ${row.displayName}` });
  }

  const revisionRows = await db
    .select({ id: postRevisions.id, postTitle: posts.title })
    .from(postRevisions)
    .leftJoin(posts, eq(postRevisions.postId, posts.id))
    .where(
      or(
        sql`${postRevisions.snapshotJson}->>'cover_media_id' = ${mediaId}`,
        sql`${postRevisions.snapshotJson}->>'og_media_id' = ${mediaId}`,
        sql`${postRevisions.snapshotJson}::text LIKE ${urlPattern}`,
      ),
    )
    .limit(MAX_REFERENCES_PER_KIND);
  for (const row of revisionRows) {
    references.push({
      kind: "revision",
      label: row.postTitle
        ? `Phiên bản cũ của bài “${row.postTitle}”`
        : "Phiên bản cũ của một bài viết đã xoá",
    });
  }

  return references;
}

export type MediaArchiveInfoResult =
  | { ok: true; inUse: boolean; references: readonly StudioMediaReference[] }
  | { ok: false; error: "forbidden" | "not_found" | "db_error" };

/**
 * Tra tham chiếu còn lại của một ảnh đã lưu trữ (hiển thị sau khi lưu trữ).
 * Chỉ trả khi actor được xem ảnh theo `media:view`.
 */
export async function getStudioMediaArchiveInfo(
  actor: AuthActor,
  mediaId: string,
): Promise<MediaArchiveInfoResult> {
  try {
    const db = getDb();
    const rows = await db
      .select({ id: media.id, uploaderId: media.uploaderId, url: media.url })
      .from(media)
      .where(eq(media.id, mediaId))
      .limit(1);
    const existing = rows[0];
    if (!existing) return { ok: false, error: "not_found" };
    if (!can(actor, "media:view", { ownerId: existing.uploaderId })) {
      return { ok: false, error: "forbidden" };
    }
    const references = await findMediaReferences(db, existing.id, existing.url);
    return { ok: true, inUse: references.length > 0, references };
  } catch (error) {
    logMutationError("media archive info", error);
    return { ok: false, error: "db_error" };
  }
}

export async function archiveMedia(
  actor: AuthActor,
  mediaId: string,
): Promise<ArchiveMediaResult> {
  try {
    const db = getDb();
    const existingRows = await db
      .select({
        id: media.id,
        uploaderId: media.uploaderId,
        url: media.url,
        status: media.status,
      })
      .from(media)
      .where(eq(media.id, mediaId))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return { ok: false, error: "not_found" };
    if (!canManageStudioMedia(actor, existing.uploaderId)) {
      return { ok: false, error: "forbidden" };
    }

    const alreadyArchived = existing.status === "archived";
    if (!alreadyArchived) {
      await db
        .update(media)
        .set({ status: "archived" })
        .where(eq(media.id, mediaId));
    }

    const references = await findMediaReferences(db, existing.id, existing.url);
    return {
      ok: true,
      alreadyArchived,
      inUse: references.length > 0,
      references,
    };
  } catch (error) {
    logMutationError("media archive", error);
    return { ok: false, error: "db_error" };
  }
}
