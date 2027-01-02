/**
 * Truy vấn dữ liệu cho trình soạn thảo Studio (P3-04, server-only) và cấu hình
 * SEO của bài (P3-06).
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
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { categories, media, posts, profiles } from "@/db/schema";
import { can, type AuthActor } from "@/features/auth/permissions";
import {
  formatDateTime,
  formatSiteDateTimeLocal,
  parseDateOrNull,
  toSiteIsoString,
} from "@/lib/date";
import { compileTiptapContent } from "@/lib/editor/compile";
import { TiptapValidationError } from "@/lib/editor/schema";
import {
  buildStudioPostEditHref,
  buildStudioPostPreviewHref,
  createEditorInitialDoc,
  isStudioPostId,
} from "./editor-model";
import { normalizeArticleType } from "./seo-model";
import { isPostStatus, isPostVisibility } from "./status";
import {
  STUDIO_EDITOR_MEDIA_LIMIT,
  type StudioEditablePost,
  type StudioEditorMediaItem,
  type StudioEditorMediaList,
  type StudioPreviewData,
  type StudioSeoFaq,
  type StudioSeoMedia,
  type StudioSeoSource,
} from "./types";

const coverMedia = alias(media, "studio_cover_media");
const ogMedia = alias(media, "studio_og_media");

function logStudioError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[studio] ${scope} unavailable (${name}); using safe fallback.`);
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

function toSeoMedia(
  url: unknown,
  altText: unknown,
  caption: unknown,
  credit: unknown,
  width: unknown,
  height: unknown,
): StudioSeoMedia | null {
  const safeUrl = text(url);
  if (!safeUrl) return null;
  return {
    id: "",
    url: safeUrl,
    width: typeof width === "number" && Number.isInteger(width) && width > 0 ? width : null,
    height: typeof height === "number" && Number.isInteger(height) && height > 0 ? height : null,
    altText: text(altText),
    caption: text(caption),
    credit: text(credit),
  };
}

function normalizeKeyTakeaways(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const result: string[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const value = text((item as { text?: unknown }).text);
    if (value) result.push(value);
  }
  return result;
}

function normalizeSources(raw: unknown): StudioSeoSource[] {
  if (!Array.isArray(raw)) return [];
  const result: StudioSeoSource[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as {
      title?: unknown;
      url?: unknown;
      publisher?: unknown;
      accessed_at?: unknown;
    };
    const accessedRaw = record.accessed_at;
    const accessedDate =
      typeof accessedRaw === "string" && accessedRaw.trim()
        ? parseDateOrNull(accessedRaw.trim())
        : null;
    const source: StudioSeoSource = {
      title: text(record.title),
      url: text(record.url),
      publisher: text(record.publisher),
      accessedAt: accessedDate ? toSiteIsoString(accessedDate).slice(0, 10) : "",
    };
    if (source.title || source.url || source.publisher || source.accessedAt) {
      result.push(source);
    }
  }
  return result;
}

function normalizeFaq(raw: unknown): StudioSeoFaq[] {
  if (!Array.isArray(raw)) return [];
  const result: StudioSeoFaq[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as { question?: unknown; answer?: unknown };
    const entry: StudioSeoFaq = {
      question: text(record.question),
      answer: text(record.answer),
    };
    if (entry.question || entry.answer) result.push(entry);
  }
  return result;
}

function normalizeKeywords(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    const value = text(item);
    if (!value) continue;
    const key = value.toLocaleLowerCase("vi-VN");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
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
        excerpt: posts.excerpt,
        status: posts.status,
        visibility: posts.visibility,
        articleType: posts.articleType,
        authorId: posts.authorId,
        categoryId: posts.primaryCategoryId,
        contentJson: posts.contentJson,
        contentVersion: posts.contentVersion,
        updatedAt: posts.updatedAt,
        publishedAt: posts.publishedAt,
        scheduledFor: posts.scheduledFor,
        seoTitle: posts.seoTitle,
        seoDescription: posts.seoDescription,
        focusKeyword: posts.focusKeyword,
        secondaryKeywords: posts.secondaryKeywords,
        canonicalUrl: posts.canonicalUrl,
        noindex: posts.noindex,
        keyTakeaways: posts.keyTakeaways,
        sources: posts.sources,
        faq: posts.faq,
        coverMediaId: posts.coverMediaId,
        ogMediaId: posts.ogMediaId,
        categorySlug: categories.slug,
        categoryName: categories.name,
        authorName: profiles.displayName,
        authorBio: profiles.bio,
        coverUrl: coverMedia.url,
        coverAlt: coverMedia.altText,
        coverCaption: coverMedia.caption,
        coverCredit: coverMedia.credit,
        coverWidth: coverMedia.width,
        coverHeight: coverMedia.height,
        ogUrl: ogMedia.url,
        ogAlt: ogMedia.altText,
        ogCaption: ogMedia.caption,
        ogCredit: ogMedia.credit,
        ogWidth: ogMedia.width,
        ogHeight: ogMedia.height,
      })
      .from(posts)
      .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
      .leftJoin(profiles, eq(posts.authorId, profiles.id))
      .leftJoin(
        coverMedia,
        and(eq(posts.coverMediaId, coverMedia.id), eq(coverMedia.status, "active")),
      )
      .leftJoin(ogMedia, and(eq(posts.ogMediaId, ogMedia.id), eq(ogMedia.status, "active")))
      .where(eq(posts.id, postId))
      .limit(1);

    const row = rows[0];
    if (!row || !isPostStatus(row.status)) return null;
    if (!can(actor, "post:edit", { ownerId: row.authorId, status: row.status })) return null;

    const date = parseDateOrNull(row.updatedAt);
    const published = row.publishedAt ? parseDateOrNull(row.publishedAt) : null;
    const scheduled = row.scheduledFor ? parseDateOrNull(row.scheduledFor) : null;
    const version =
      typeof row.contentVersion === "number" &&
      Number.isInteger(row.contentVersion) &&
      row.contentVersion >= 1
        ? row.contentVersion
        : 1;
    const cover = toSeoMedia(
      row.coverUrl,
      row.coverAlt,
      row.coverCaption,
      row.coverCredit,
      row.coverWidth,
      row.coverHeight,
    );
    const og = toSeoMedia(
      row.ogUrl,
      row.ogAlt,
      row.ogCaption,
      row.ogCredit,
      row.ogWidth,
      row.ogHeight,
    );
    if (cover) cover.id = text(row.coverMediaId);
    if (og) og.id = text(row.ogMediaId);

    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      dek: row.dek ?? "",
      excerpt: row.excerpt ?? "",
      status: row.status,
      visibility: isPostVisibility(row.visibility) ? row.visibility : "private",
      articleType: normalizeArticleType(row.articleType),
      contentJson: createEditorInitialDoc(row.contentJson),
      contentVersion: version,
      categoryId: row.categoryId,
      categorySlug: text(row.categorySlug),
      categoryName: row.categoryName?.trim() || null,
      authorId: row.authorId,
      authorName: row.authorName?.trim() || null,
      authorBio: text(row.authorBio),
      updatedAtLabel: date ? formatDateTime(date) : "—",
      updatedAtIso: date ? toSiteIsoString(date) : "",
      publishedAtIso: published ? toSiteIsoString(published) : "",
      scheduledForIso: scheduled ? toSiteIsoString(scheduled) : "",
      scheduledForLocal: scheduled ? formatSiteDateTimeLocal(scheduled) : "",
      seoTitle: text(row.seoTitle),
      seoDescription: text(row.seoDescription),
      focusKeyword: text(row.focusKeyword),
      secondaryKeywords: normalizeKeywords(row.secondaryKeywords),
      canonicalUrl: text(row.canonicalUrl),
      noindex: Boolean(row.noindex),
      keyTakeaways: normalizeKeyTakeaways(row.keyTakeaways),
      sources: normalizeSources(row.sources),
      faq: normalizeFaq(row.faq),
      coverMediaId: text(row.coverMediaId),
      ogMediaId: text(row.ogMediaId),
      cover,
      og,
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
