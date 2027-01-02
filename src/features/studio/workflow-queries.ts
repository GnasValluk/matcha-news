/**
 * Truy vấn workflow duyệt bài + lịch sử phiên bản + phản hồi biên tập (P3-07, server-only).
 *
 * - `getStudioPostWorkflowData`: dữ liệu cho panel workflow trong trình soạn
 *   thảo — thao tác khả dụng theo quyền + trạng thái, checklist xuất bản
 *   (`evaluateSeoChecklist`), 30 phiên bản gần nhất và phản hồi yêu cầu sửa
 *   mới nhất (đọc từ `audit_logs` `post.request_changes`).
 * - `listStudioReviewQueue`: hàng đợi `/studio/duyet-bai` chỉ cho editor+
 *   (`post:edit_any`); lọc `status` + `q` không dấu, phân trang 10, kèm số
 *   lượng từng trạng thái. Không N+1: 3 truy vấn cố định (counts, count, rows
 *   join sẵn chuyên mục/tác giả/ảnh bìa/OG).
 * - Không cache dùng chung; lỗi DB chỉ log tên lỗi → fallback an toàn.
 */
import { and, asc, count, desc, eq, inArray, sql, type SQL, type SQLWrapper } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import {
  auditLogs,
  categories,
  media,
  postRevisions,
  posts,
  profiles,
  type FaqEntry,
  type KeyTakeaway,
  type PostRevisionSnapshot,
} from "@/db/schema";
import { can, type AuthActor } from "@/features/auth/permissions";
import {
  formatDateTime,
  formatSiteDateTimeLocal,
  getCurrentDate,
  parseDateOrNull,
  toSiteIsoString,
} from "@/lib/date";
import { buildPagination } from "@/lib/pagination";
import { normalizeSearchText } from "@/lib/search/normalize";
import { buildStudioPostEditHref } from "./editor-model";
import { evaluateSeoChecklist, normalizeArticleType } from "./seo-model";
import { isPostStatus, POST_STATUS_LABELS } from "./status";
import {
  buildWorkflowActionOptions,
  canRestoreWorkflowRevision,
  canSaveWorkflowRevision,
  isAutoRevisionNote,
  STUDIO_MANUAL_REVISION_DEFAULT_NOTE,
} from "./workflow-model";
import {
  STUDIO_REVIEW_PAGE_SIZE,
  STUDIO_REVIEW_QUEUE_STATUSES,
  STUDIO_WORKFLOW_REVISIONS_LIMIT,
  type StudioEditablePost,
  type StudioEditorialFeedback,
  type StudioPostRevisionItem,
  type StudioPostWorkflowData,
  type StudioReviewQueueData,
  type StudioReviewQueueItem,
  type StudioReviewQueueParams,
  type StudioReviewQueueStatus,
} from "./types";

const coverMedia = alias(media, "review_cover_media");
const ogMedia = alias(media, "review_og_media");
const authorProfile = alias(profiles, "review_author_profile");

function logStudioError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[studio] ${scope} unavailable (${name}); using safe fallback.`);
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

function normalizedSql(column: SQLWrapper): SQL {
  return sql`btrim(regexp_replace(translate(regexp_replace(normalize(lower(coalesce(${column}, '')), NFD), '[\\u0300-\\u036f]', '', 'g'), 'đĐ', 'dd'), '[^a-z0-9]+', ' ', 'g'))`;
}

function normalizeKeywords(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const result: string[] = [];
  for (const item of raw) {
    const value = text(item);
    if (value) result.push(value);
  }
  return result;
}

function normalizeTakeaways(raw: unknown): KeyTakeaway[] {
  if (!Array.isArray(raw)) return [];
  const result: KeyTakeaway[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const value = text((item as { text?: unknown }).text);
    if (value) result.push({ text: value });
  }
  return result;
}

function normalizeFaq(raw: unknown): FaqEntry[] {
  if (!Array.isArray(raw)) return [];
  const result: FaqEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const question = text((item as { question?: unknown }).question);
    const answer = text((item as { answer?: unknown }).answer);
    if (question || answer) result.push({ question, answer });
  }
  return result;
}

function normalizeSourcesForChecklist(raw: unknown): Array<{
  title: string;
  url: string;
  publisher?: string;
  accessedAt?: string;
}> {
  if (!Array.isArray(raw)) return [];
  const result: Array<{ title: string; url: string; publisher?: string; accessedAt?: string }> = [];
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
    const title = text(record.title);
    const url = text(record.url);
    const publisher = text(record.publisher);
    const accessedAt = accessedDate ? toSiteIsoString(accessedDate).slice(0, 10) : "";
    if (!title && !url && !publisher && !accessedAt) continue;
    result.push({
      title,
      url,
      ...(publisher ? { publisher } : {}),
      ...(accessedAt ? { accessedAt } : {}),
    });
  }
  return result;
}

function createEmptyWorkflowData(post: StudioEditablePost): StudioPostWorkflowData {
  return {
    ok: false,
    actions: [],
    revisions: [],
    revisionsOk: false,
    feedback: null,
    feedbackOk: false,
    publishReady: false,
    blockingLabels: [],
    canSaveRevision: false,
    canRestoreRevision: false,
    scheduledForLocal: post.scheduledForLocal,
  };
}

/** Dữ liệu panel workflow của một bài đã tải được qua `post:edit`. */
export async function getStudioPostWorkflowData(
  actor: AuthActor,
  post: StudioEditablePost,
): Promise<StudioPostWorkflowData> {
  const target = { authorId: post.authorId, status: post.status };
  if (!can(actor, "post:edit", { ownerId: post.authorId, status: post.status })) {
    return createEmptyWorkflowData(post);
  }

  const now = getCurrentDate();
  const evaluation = evaluateSeoChecklist({
    title: post.title,
    dek: post.dek,
    excerpt: post.excerpt,
    slug: post.slug,
    seoTitle: post.seoTitle,
    seoDescription: post.seoDescription,
    focusKeyword: post.focusKeyword,
    secondaryKeywords: post.secondaryKeywords,
    canonicalUrl: post.canonicalUrl,
    noindex: post.noindex,
    articleType: normalizeArticleType(post.articleType),
    keyTakeaways: post.keyTakeaways,
    sources: post.sources,
    faq: post.faq,
    cover: post.cover ? { url: post.cover.url, altText: post.cover.altText } : null,
    og: post.og ? { url: post.og.url, altText: post.og.altText } : null,
    authorName: post.authorName,
    authorBio: post.authorBio,
    updatedAtIso: post.updatedAtIso || toSiteIsoString(now),
    categorySlug: post.categorySlug,
    contentJson: post.contentJson,
  });
  const actions = buildWorkflowActionOptions({
    actor,
    post: target,
    publishReady: evaluation.publishReady,
    blockingCount: evaluation.blocking.length,
  });

  let revisionsOk = true;
  let revisions: StudioPostRevisionItem[] = [];
  try {
    const db = getDb();
    const rows = await db
      .select({
        id: postRevisions.id,
        snapshotJson: postRevisions.snapshotJson,
        changeNote: postRevisions.changeNote,
        createdAt: postRevisions.createdAt,
        editorName: profiles.displayName,
      })
      .from(postRevisions)
      .leftJoin(profiles, eq(postRevisions.editorId, profiles.id))
      .where(eq(postRevisions.postId, post.id))
      .orderBy(desc(postRevisions.createdAt), desc(postRevisions.id))
      .limit(STUDIO_WORKFLOW_REVISIONS_LIMIT);

    revisions = rows.map((row) => {
      const snapshot = (row.snapshotJson ?? {}) as Partial<PostRevisionSnapshot>;
      const note = text(row.changeNote) || STUDIO_MANUAL_REVISION_DEFAULT_NOTE;
      const createdDate = row.createdAt ? parseDateOrNull(row.createdAt) : null;
      const contentText = typeof snapshot.content_text === "string" ? snapshot.content_text.trim() : "";
      const wordCount = contentText ? contentText.split(/\s+/).length : 0;
      return {
        id: row.id,
        title: text(snapshot.title) || "Không rõ tiêu đề",
        changeNote: note,
        editorName: text(row.editorName) || null,
        createdAtLabel: createdDate ? formatDateTime(createdDate) : "—",
        createdAtIso: createdDate ? toSiteIsoString(createdDate) : "",
        wordCount,
        isAuto: isAutoRevisionNote(note),
      };
    });
  } catch (error) {
    revisionsOk = false;
    revisions = [];
    logStudioError("workflow revisions", error);
  }

  let feedbackOk = true;
  let feedback: StudioEditorialFeedback | null = null;
  try {
    const db = getDb();
    const rows = await db
      .select({
        meta: auditLogs.meta,
        createdAt: auditLogs.createdAt,
        actorName: profiles.displayName,
      })
      .from(auditLogs)
      .leftJoin(profiles, eq(auditLogs.actorId, profiles.id))
      .where(
        and(
          eq(auditLogs.entityType, "post"),
          eq(auditLogs.entityId, post.id),
          eq(auditLogs.action, "post.request_changes"),
        ),
      )
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(1);
    const row = rows[0];
    const meta = row && row.meta && typeof row.meta === "object" ? (row.meta as Record<string, unknown>) : null;
    const note = text(meta?.note);
    if (row && note) {
      const createdDate = row.createdAt ? parseDateOrNull(row.createdAt) : null;
      feedback = {
        note: note.slice(0, 2000),
        actorName: text(row.actorName) || null,
        createdAtLabel: createdDate ? formatDateTime(createdDate) : "—",
        createdAtIso: createdDate ? toSiteIsoString(createdDate) : "",
      };
    }
  } catch (error) {
    feedbackOk = false;
    feedback = null;
    logStudioError("workflow feedback", error);
  }

  return {
    ok: true,
    actions,
    revisions,
    revisionsOk,
    feedback,
    feedbackOk,
    publishReady: evaluation.publishReady,
    blockingLabels: evaluation.blocking.map((item) => item.label),
    canSaveRevision: canSaveWorkflowRevision(actor, target),
    canRestoreRevision: canRestoreWorkflowRevision(actor, target),
    scheduledForLocal: post.scheduledForLocal,
  };
}

function emptyReviewQueue(params: StudioReviewQueueParams, forbidden: boolean): StudioReviewQueueData {
  return {
    ok: false,
    forbidden,
    items: [],
    meta: buildPagination(0, { page: params.page, pageSize: STUDIO_REVIEW_PAGE_SIZE }),
    filters: { status: params.status, q: params.q },
    counts: {},
  };
}

interface ReviewRow {
  id: string;
  slug: string;
  title: string;
  dek: string | null;
  excerpt: string | null;
  contentJson: unknown;
  articleType: unknown;
  status: string;
  authorId: string;
  authorName: string | null;
  authorBio: string | null;
  categorySlug: string | null;
  categoryName: string | null;
  updatedAt: Date | string | null;
  scheduledFor: Date | string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  secondaryKeywords: unknown;
  canonicalUrl: string | null;
  noindex: boolean | null;
  keyTakeaways: unknown;
  faq: unknown;
  sources: unknown;
  coverUrl: string | null;
  coverAlt: string | null;
  ogUrl: string | null;
  ogAlt: string | null;
}

/** Hàng đợi duyệt bài `/studio/duyet-bai` (chỉ editor+). */
export async function listStudioReviewQueue(
  actor: AuthActor,
  params: StudioReviewQueueParams,
): Promise<StudioReviewQueueData> {
  if (!can(actor, "post:edit_any")) return emptyReviewQueue(params, true);

  try {
    const db = getDb();
    const countRows = await db
      .select({ status: posts.status, total: count() })
      .from(posts)
      .where(inArray(posts.status, [...STUDIO_REVIEW_QUEUE_STATUSES]))
      .groupBy(posts.status);
    const counts: Partial<Record<StudioReviewQueueStatus, number>> = {};
    for (const status of STUDIO_REVIEW_QUEUE_STATUSES) counts[status] = 0;
    for (const row of countRows) {
      if (typeof row.status === "string" && row.status in counts) {
        const value = Number(row.total);
        counts[row.status as StudioReviewQueueStatus] =
          Number.isFinite(value) && value > 0 ? Math.trunc(value) : 0;
      }
    }

    const conditions: SQL[] = [eq(posts.status, params.status)];
    const tokens = normalizeSearchText(params.q)
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 8);
    if (tokens.length > 0) {
      const documentNorm = sql`concat_ws(' ', ${normalizedSql(posts.title)}, ${normalizedSql(posts.dek)}, ${normalizedSql(posts.slug)})`;
      for (const token of tokens) {
        conditions.push(sql`${documentNorm} LIKE ${`%${token}%`}`);
      }
    }
    const where = and(...conditions);

    const totalRows = await db.select({ total: count() }).from(posts).where(where);
    const rawTotal = totalRows[0]?.total;
    const numericTotal = Number(rawTotal ?? 0);
    const total = Number.isFinite(numericTotal) && numericTotal > 0 ? Math.trunc(numericTotal) : 0;
    const meta = buildPagination(total, { page: params.page, pageSize: STUDIO_REVIEW_PAGE_SIZE });

    if (total === 0) {
      return {
        ok: true,
        forbidden: false,
        items: [],
        meta,
        filters: { status: params.status, q: params.q },
        counts,
      };
    }

    const rawRows = (await db
      .select({
        id: posts.id,
        slug: posts.slug,
        title: posts.title,
        dek: posts.dek,
        excerpt: posts.excerpt,
        contentJson: posts.contentJson,
        articleType: posts.articleType,
        status: posts.status,
        authorId: posts.authorId,
        authorName: authorProfile.displayName,
        authorBio: authorProfile.bio,
        categorySlug: categories.slug,
        categoryName: categories.name,
        updatedAt: posts.updatedAt,
        scheduledFor: posts.scheduledFor,
        seoTitle: posts.seoTitle,
        seoDescription: posts.seoDescription,
        focusKeyword: posts.focusKeyword,
        secondaryKeywords: posts.secondaryKeywords,
        canonicalUrl: posts.canonicalUrl,
        noindex: posts.noindex,
        keyTakeaways: posts.keyTakeaways,
        faq: posts.faq,
        sources: posts.sources,
        coverUrl: coverMedia.url,
        coverAlt: coverMedia.altText,
        ogUrl: ogMedia.url,
        ogAlt: ogMedia.altText,
      })
      .from(posts)
      .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
      .leftJoin(authorProfile, eq(posts.authorId, authorProfile.id))
      .leftJoin(
        coverMedia,
        and(eq(posts.coverMediaId, coverMedia.id), eq(coverMedia.status, "active")),
      )
      .leftJoin(ogMedia, and(eq(posts.ogMediaId, ogMedia.id), eq(ogMedia.status, "active")))
      .where(where)
      .orderBy(asc(posts.updatedAt), asc(posts.id))
      .limit(meta.limit)
      .offset(meta.offset)) as ReviewRow[];

    const now = getCurrentDate();
    const items: StudioReviewQueueItem[] = [];
    for (const row of rawRows) {
      if (!isPostStatus(row.status)) continue;
      const updatedDate = row.updatedAt ? parseDateOrNull(row.updatedAt) : null;
      const scheduledDate = row.scheduledFor ? parseDateOrNull(row.scheduledFor) : null;
      const evaluation = evaluateSeoChecklist({
        title: row.title,
        dek: row.dek ?? "",
        excerpt: row.excerpt ?? "",
        slug: row.slug,
        seoTitle: row.seoTitle ?? "",
        seoDescription: row.seoDescription ?? "",
        focusKeyword: row.focusKeyword ?? "",
        secondaryKeywords: normalizeKeywords(row.secondaryKeywords),
        canonicalUrl: row.canonicalUrl ?? "",
        noindex: Boolean(row.noindex),
        articleType: normalizeArticleType(row.articleType),
        keyTakeaways: normalizeTakeaways(row.keyTakeaways).map((item) => item.text),
        sources: normalizeSourcesForChecklist(row.sources),
        faq: normalizeFaq(row.faq),
        cover: row.coverUrl ? { url: row.coverUrl, altText: row.coverAlt ?? "" } : null,
        og: row.ogUrl ? { url: row.ogUrl, altText: row.ogAlt ?? "" } : null,
        authorName: text(row.authorName) || null,
        authorBio: text(row.authorBio),
        updatedAtIso: updatedDate ? toSiteIsoString(updatedDate) : toSiteIsoString(now),
        categorySlug: text(row.categorySlug),
        contentJson: row.contentJson,
      });
      const actions = buildWorkflowActionOptions({
        actor,
        post: { authorId: row.authorId, status: row.status },
        publishReady: evaluation.publishReady,
        blockingCount: evaluation.blocking.length,
      });
      items.push({
        id: row.id,
        slug: row.slug,
        title: row.title,
        dek: text(row.dek),
        status: row.status,
        authorName: text(row.authorName) || null,
        categoryName: text(row.categoryName) || null,
        updatedAtLabel: updatedDate ? formatDateTime(updatedDate) : "—",
        updatedAtIso: updatedDate ? toSiteIsoString(updatedDate) : "",
        scheduledForLabel: scheduledDate ? formatDateTime(scheduledDate) : "Chưa đặt lịch",
        scheduledForIso: scheduledDate ? toSiteIsoString(scheduledDate) : "",
        scheduledForLocal: scheduledDate ? formatSiteDateTimeLocal(scheduledDate) : "",
        editHref: buildStudioPostEditHref(row.id),
        publishReady: evaluation.publishReady,
        blockingCount: evaluation.blocking.length,
        blockingLabels: evaluation.blocking.map((item) => item.label),
        actions,
      });
    }

    return {
      ok: true,
      forbidden: false,
      items,
      meta,
      filters: { status: params.status, q: params.q },
      counts,
    };
  } catch (error) {
    logStudioError("review queue", error);
    return emptyReviewQueue(params, false);
  }
}

export const STUDIO_REVIEW_STATUS_OPTIONS = STUDIO_REVIEW_QUEUE_STATUSES.map((status) => ({
  value: status,
  label: POST_STATUS_LABELS[status],
}));
