/**
 * Truy vấn dữ liệu cho trình soạn thảo Studio (P3-04, server-only).
 *
 * - Không cache dùng chung: mỗi phiên có phạm vi quyền khác nhau.
 * - `getStudioEditablePost` chỉ trả bài khi người xem thực sự có quyền sửa
 *   (`post:edit`): editor+ sửa mọi bài trừ `archived`; contributor/author chỉ
 *   bài của mình ở trạng thái `draft`/`changes_requested`.
 * - `listStudioMediaOptions` chỉ đọc ảnh đang hoạt động trong phạm vi
 *   `media:view` (author+ thấy toàn bộ, contributor chỉ ảnh do mình tải lên).
 * - Lỗi DB → `null`/rỗng an toàn, chỉ log tên lỗi, không lộ DSN.
 */
import { and, desc, eq, like } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, media, posts, profiles } from "@/db/schema";
import { can, type AuthActor } from "@/features/auth/permissions";
import { formatDateTime, parseDateOrNull, toSiteIsoString } from "@/lib/date";
import { compileTiptapContent } from "@/lib/editor/compile";
import { TiptapValidationError } from "@/lib/editor/schema";
import {
  buildStudioPostEditHref,
  buildStudioPostPreviewHref,
  createEditorInitialDoc,
  isStudioPostId,
} from "./editor-model";
import { isPostStatus } from "./status";
import {
  STUDIO_EDITOR_MEDIA_LIMIT,
  type StudioEditablePost,
  type StudioEditorMediaItem,
  type StudioEditorMediaList,
  type StudioPreviewData,
} from "./types";

function logStudioError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[studio] ${scope} unavailable (${name}); using safe fallback.`);
}

/** Bài viết cho trình soạn thảo; `null` khi không tồn tại hoặc không đủ quyền sửa. */
export async function getStudioEditablePost(
  actor: AuthActor,
  postId: string,
): Promise<StudioEditablePost | null> {
  if (!isStudioPostId(postId)) return null;
  try {
    const db = getDb();
    const rows = await db
      .select({
        id: posts.id,
        slug: posts.slug,
        title: posts.title,
        dek: posts.dek,
        status: posts.status,
        authorId: posts.authorId,
        contentJson: posts.contentJson,
        contentVersion: posts.contentVersion,
        updatedAt: posts.updatedAt,
        categoryName: categories.name,
        authorName: profiles.displayName,
      })
      .from(posts)
      .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
      .leftJoin(profiles, eq(posts.authorId, profiles.id))
      .where(eq(posts.id, postId))
      .limit(1);

    const row = rows[0];
    if (!row || !isPostStatus(row.status)) return null;
    if (!can(actor, "post:edit", { ownerId: row.authorId, status: row.status })) return null;

    const date = parseDateOrNull(row.updatedAt);
    const version =
      typeof row.contentVersion === "number" && Number.isInteger(row.contentVersion) && row.contentVersion >= 1
        ? row.contentVersion
        : 1;
    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      dek: row.dek ?? "",
      status: row.status,
      contentJson: createEditorInitialDoc(row.contentJson),
      contentVersion: version,
      categoryName: row.categoryName?.trim() || null,
      authorName: row.authorName?.trim() || null,
      updatedAtLabel: date ? formatDateTime(date) : "—",
      updatedAtIso: date ? toSiteIsoString(date) : "",
      editHref: buildStudioPostEditHref(row.id),
      previewHref: buildStudioPostPreviewHref(row.id),
    };
  } catch (error) {
    logStudioError("editable post", error);
    return null;
  }
}

/** Danh sách ảnh media được phép chèn; lỗi DB → `{ ok: false, items: [] }`. */
export async function listStudioMediaOptions(actor: AuthActor): Promise<StudioEditorMediaList> {
  const canViewAll = can(actor, "media:view");
  const canViewOwn = can(actor, "media:view", { ownerId: actor.id });
  if (!canViewAll && !canViewOwn) return { ok: true, items: [] };

  try {
    const db = getDb();
    const conditions = [eq(media.status, "active"), like(media.mimeType, "image/%")];
    if (!canViewAll) conditions.push(eq(media.uploaderId, actor.id));
    const rows = await db
      .select({
        id: media.id,
        url: media.url,
        width: media.width,
        height: media.height,
        altText: media.altText,
        caption: media.caption,
        credit: media.credit,
        mimeType: media.mimeType,
      })
      .from(media)
      .where(and(...conditions))
      .orderBy(desc(media.createdAt), desc(media.id))
      .limit(STUDIO_EDITOR_MEDIA_LIMIT);

    const items: StudioEditorMediaItem[] = [];
    for (const row of rows) {
      const width = Number.isInteger(row.width) && row.width > 0 ? row.width : null;
      const height = Number.isInteger(row.height) && row.height > 0 ? row.height : null;
      items.push({
        id: row.id,
        url: row.url,
        width,
        height,
        altText: row.altText ?? "",
        caption: row.caption ?? "",
        credit: row.credit ?? "",
        mimeType: row.mimeType,
      });
    }
    return { ok: true, items };
  } catch (error) {
    logStudioError("editor media options", error);
    return { ok: false, items: [] };
  }
}

/** Dữ liệu xem trước: luôn compile lại từ JSON ở server, không nhận HTML từ client. */
export async function getStudioPreviewData(
  actor: AuthActor,
  postId: string,
): Promise<StudioPreviewData | null> {
  const post = await getStudioEditablePost(actor, postId);
  if (!post) return null;
  try {
    const compiled = compileTiptapContent(post.contentJson);
    return {
      post,
      html: compiled.html,
      toc: compiled.toc,
      readingMinutes: compiled.readingMinutes,
      wordCount: compiled.wordCount,
    };
  } catch (error) {
    if (!(error instanceof TiptapValidationError)) logStudioError("preview compile", error);
    return { post, html: "", toc: [], readingMinutes: 0, wordCount: 0 };
  }
}
