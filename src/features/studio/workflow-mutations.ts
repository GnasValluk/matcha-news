/**
 * Ghi thao tác workflow duyệt bài + revision + phản hồi biên tập (P3-07, server-only).
 *
 * - Luôn kiểm tra lại quyền ở server (`can()` + ma trận chuyển trạng thái
 *   `workflow-model`): contributor chỉ gửi duyệt; author tự publish/schedule
 *   bài của mình; editor/admin chuyển được mọi bước; gỡ xuất bản chỉ editor+.
 * - Mỗi bước chuyển quan trọng tự lưu snapshot bài vào `post_revisions` trước
 *   khi ghi trạng thái mới; khôi phục tạo phiên bản mới và không ghi đè lịch sử.
 * - Audit log ghi `post.submit_review` / `post.request_changes` / `post.schedule`
 *   / `post.publish` / `post.unpublish` / `post.archive` / `post.save_revision`
 *   / `post.restore_revision` (không ghi nội dung bài, không lộ secret).
 * - Publish/schedule yêu cầu checklist SEO HARD đạt (`publishReady`), dùng
 *   chung `evaluateSeoChecklist()` với panel SEO P3-06.
 * - Publish/unpublish/archive/restore bài đã xuất bản gọi revalidate bề mặt
 *   công khai; lỗi revalidate không phá kết quả đã ghi.
 * - Lỗi DB chỉ log tên lỗi → trả mã thân thiện, không lộ DSN/stack.
 */
import { and, eq, inArray, sql } from "drizzle-orm";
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
  type SourceEntry,
  type TocEntry,
} from "@/db/schema";
import { can, type AuthActor, type PostStatus } from "@/features/auth/permissions";
import { revalidateAfterPostChange } from "@/features/seo/revalidate";
import { getCurrentDate, parseDateOrNull, toSiteIsoString } from "@/lib/date";
import { compileTiptapContent } from "@/lib/editor/compile";
import { TiptapValidationError } from "@/lib/editor/schema";
import type { TiptapDoc } from "@/lib/editor/types";
import { normalizeSearchText } from "@/lib/search/normalize";
import { isStudioPostId } from "./editor-model";
import { evaluateSeoChecklist, normalizeArticleType } from "./seo-model";
import { isPostStatus, POST_STATUS_LABELS } from "./status";
import {
  buildStudioPostsWorkflowNoticeHref,
  canPerformWorkflowTransition,
  canRestoreWorkflowRevision,
  canSaveWorkflowRevision,
  resolveWorkflowTransition,
  STUDIO_AUTO_REVISION_NOTES,
  STUDIO_MANUAL_REVISION_DEFAULT_NOTE,
  STUDIO_SNAPSHOT_TRANSITION_ACTIONS,
  validateWorkflowSchedule,
} from "./workflow-model";
import {
  STUDIO_WORKFLOW_NOTE_MAX,
  STUDIO_WORKFLOW_REVISION_NOTE_MAX,
  type StudioWorkflowAction,
  type StudioWorkflowError,
  type StudioWorkflowField,
  type StudioWorkflowRequest,
  type StudioWorkflowResult,
  type StudioWorkflowTransitionAction,
} from "./types";

/** Ghi chú tự động theo từng bước chuyển có lưu snapshot trước khi đổi trạng thái. */
const TRANSITION_SNAPSHOT_NOTES: Partial<Record<StudioWorkflowTransitionAction, string>> = {
  submit_review: STUDIO_AUTO_REVISION_NOTES.submit_review,
  request_changes: STUDIO_AUTO_REVISION_NOTES.request_changes,
  publish: STUDIO_AUTO_REVISION_NOTES.publish,
  archive: STUDIO_AUTO_REVISION_NOTES.archive,
};

const coverMedia = alias(media, "workflow_cover_media");
const ogMedia = alias(media, "workflow_og_media");
const authorProfile = alias(profiles, "workflow_author_profile");

function logMutationError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[studio] ${scope} failed (${name}); returning safe error.`);
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

function fieldError(
  field: StudioWorkflowField,
  message: string,
): Partial<Record<StudioWorkflowField, string>> {
  return { [field]: message };
}

function failure(
  error: StudioWorkflowError,
  extra: {
    message?: string;
    fieldErrors?: Partial<Record<StudioWorkflowField, string>>;
    blocking?: readonly string[];
  } = {},
): StudioWorkflowResult {
  return {
    ok: false,
    error,
    ...(extra.message ? { message: extra.message } : {}),
    ...(extra.fieldErrors ? { fieldErrors: extra.fieldErrors } : {}),
    ...(extra.blocking ? { blocking: extra.blocking } : {}),
  };
}

class WorkflowConflictError extends Error {
  constructor() {
    super("workflow_state_changed");
    this.name = "WorkflowConflictError";
  }
}

const AUDIT_ACTIONS: Readonly<Record<StudioWorkflowAction, string>> = {
  submit_review: "post.submit_review",
  request_changes: "post.request_changes",
  schedule: "post.schedule",
  publish: "post.publish",
  unpublish: "post.unpublish",
  archive: "post.archive",
  save_revision: "post.save_revision",
  restore_revision: "post.restore_revision",
};

const NOTE_BEARING_ACTIONS: ReadonlySet<StudioWorkflowAction> = new Set([
  "submit_review",
  "request_changes",
]);

function normalizeKeywordList(raw: unknown): string[] {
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

function normalizeSourcesForSnapshot(raw: unknown): SourceEntry[] {
  if (!Array.isArray(raw)) return [];
  const result: SourceEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as {
      title?: unknown;
      url?: unknown;
      publisher?: unknown;
      accessed_at?: unknown;
    };
    const title = text(record.title);
    const url = text(record.url);
    const publisher = text(record.publisher);
    const accessedAt = text(record.accessed_at);
    if (!title && !url && !publisher && !accessedAt) continue;
    result.push({
      title,
      url,
      ...(publisher ? { publisher } : {}),
      ...(accessedAt ? { accessed_at: accessedAt } : {}),
    });
  }
  return result;
}

function normalizeToc(raw: unknown): TocEntry[] {
  if (!Array.isArray(raw)) return [];
  const result: TocEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as { id?: unknown; text?: unknown; level?: unknown };
    const id = text(record.id);
    const label = text(record.text);
    const level = record.level;
    if (!id || !label || (level !== 2 && level !== 3 && level !== 4)) continue;
    result.push({ id, text: label, level });
  }
  return result;
}

function normalizeNullableText(value: unknown): string | null {
  const normalized = text(value);
  return normalized ? normalized : null;
}

interface WorkflowPostRow {
  id: string;
  slug: string;
  title: string;
  dek: string | null;
  excerpt: string | null;
  contentJson: unknown;
  contentHtml: string | null;
  contentText: string | null;
  toc: unknown;
  readingMinutes: number | null;
  articleType: unknown;
  status: string;
  authorId: string;
  editorId: string | null;
  coverMediaId: string | null;
  ogMediaId: string | null;
  publishedAt: unknown;
  scheduledFor: unknown;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  secondaryKeywords: unknown;
  canonicalUrl: string | null;
  noindex: boolean | null;
  keyTakeaways: unknown;
  faq: unknown;
  sources: unknown;
  updatedAt: unknown;
  categorySlug: string | null;
  authorName: string | null;
  authorBio: string | null;
  coverUrl: string | null;
  coverAlt: string | null;
  ogUrl: string | null;
  ogAlt: string | null;
}

function buildRevisionSnapshot(row: WorkflowPostRow): PostRevisionSnapshot {
  return {
    slug: row.slug,
    title: row.title,
    dek: row.dek ?? "",
    excerpt: row.excerpt ?? "",
    content_json: (row.contentJson ?? { type: "doc", content: [] }) as TiptapDoc,
    content_html: row.contentHtml ?? "",
    content_text: row.contentText ?? "",
    toc: normalizeToc(row.toc),
    seo_title: row.seoTitle ?? null,
    seo_description: row.seoDescription ?? null,
    focus_keyword: row.focusKeyword ?? null,
    secondary_keywords: normalizeKeywordList(row.secondaryKeywords),
    canonical_url: row.canonicalUrl ?? null,
    noindex: Boolean(row.noindex),
    cover_media_id: row.coverMediaId ?? null,
    og_media_id: row.ogMediaId ?? null,
    key_takeaways: normalizeTakeaways(row.keyTakeaways),
    faq: normalizeFaq(row.faq),
    sources: normalizeSourcesForSnapshot(row.sources),
  };
}

function evaluateRowReadiness(row: WorkflowPostRow, now: Date) {
  return evaluateSeoChecklist({
    title: row.title,
    dek: row.dek ?? "",
    excerpt: row.excerpt ?? "",
    slug: row.slug,
    seoTitle: row.seoTitle ?? "",
    seoDescription: row.seoDescription ?? "",
    focusKeyword: row.focusKeyword ?? "",
    secondaryKeywords: normalizeKeywordList(row.secondaryKeywords),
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
    updatedAtIso: toSiteIsoString(now),
    categorySlug: text(row.categorySlug),
    contentJson: row.contentJson,
  });
}

async function loadWorkflowPost(postId: string): Promise<WorkflowPostRow | null> {
  const db = getDb();
  const rows = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      dek: posts.dek,
      excerpt: posts.excerpt,
      contentJson: posts.contentJson,
      contentHtml: posts.contentHtml,
      contentText: posts.contentText,
      toc: posts.toc,
      readingMinutes: posts.readingMinutes,
      articleType: posts.articleType,
      status: posts.status,
      authorId: posts.authorId,
      editorId: posts.editorId,
      coverMediaId: posts.coverMediaId,
      ogMediaId: posts.ogMediaId,
      publishedAt: posts.publishedAt,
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
      updatedAt: posts.updatedAt,
      categorySlug: categories.slug,
      authorName: authorProfile.displayName,
      authorBio: authorProfile.bio,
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
    .where(eq(posts.id, postId))
    .limit(1);
  const row = rows[0];
  return row ? (row as WorkflowPostRow) : null;
}

function successResult(
  action: StudioWorkflowAction,
  status: PostStatus,
  extra: {
    scheduledForLocal?: string;
    publishedAtIso?: string;
    revisionId?: string;
    redirectTo?: string;
  } = {},
): StudioWorkflowResult {
  return {
    ok: true,
    action,
    status,
    statusLabel: POST_STATUS_LABELS[status],
    ...(extra.scheduledForLocal ? { scheduledForLocal: extra.scheduledForLocal } : {}),
    ...(extra.publishedAtIso ? { publishedAtIso: extra.publishedAtIso } : {}),
    ...(extra.revisionId ? { revisionId: extra.revisionId } : {}),
    ...(extra.redirectTo ? { redirectTo: extra.redirectTo } : {}),
  };
}

/** Thực thi một thao tác workflow (chuyển trạng thái, lưu/khôi phục phiên bản). */
export async function executeStudioWorkflow(
  actor: AuthActor,
  input: StudioWorkflowRequest,
): Promise<StudioWorkflowResult> {
  if (!isStudioPostId(input.postId)) return failure("invalid_input");

  const rawNote = typeof input.note === "string" ? input.note.trim() : "";
  if (rawNote.length > STUDIO_WORKFLOW_NOTE_MAX) {
    return failure("invalid_input", {
      message: `Ghi chú tối đa ${STUDIO_WORKFLOW_NOTE_MAX} ký tự.`,
      fieldErrors: fieldError("note", `Ghi chú tối đa ${STUDIO_WORKFLOW_NOTE_MAX} ký tự.`),
    });
  }

  try {
    const existing = await loadWorkflowPost(input.postId);
    if (!existing || !isPostStatus(existing.status)) return failure("not_found");
    const currentStatus = existing.status;
    const now = getCurrentDate();
    const db = getDb();

    if (input.action === "save_revision") {
      if (!canSaveWorkflowRevision(actor, { authorId: existing.authorId, status: currentStatus })) {
        return failure("forbidden");
      }
      if (rawNote.length > STUDIO_WORKFLOW_REVISION_NOTE_MAX) {
        return failure("invalid_input", {
          message: `Ghi chú phiên bản tối đa ${STUDIO_WORKFLOW_REVISION_NOTE_MAX} ký tự.`,
          fieldErrors: fieldError(
            "note",
            `Ghi chú phiên bản tối đa ${STUDIO_WORKFLOW_REVISION_NOTE_MAX} ký tự.`,
          ),
        });
      }
      const changeNote = rawNote || STUDIO_MANUAL_REVISION_DEFAULT_NOTE;
      const snapshot = buildRevisionSnapshot(existing);
      let revisionId = "";
      await db.transaction(async (tx) => {
        const inserted = await tx
          .insert(postRevisions)
          .values({
            postId: existing.id,
            editorId: actor.id,
            snapshotJson: snapshot,
            changeNote,
            createdAt: now,
          })
          .returning({ id: postRevisions.id });
        revisionId = inserted[0]?.id ?? "";
        if (!revisionId) throw new WorkflowConflictError();
        await tx.insert(auditLogs).values({
          actorId: actor.id,
          action: AUDIT_ACTIONS.save_revision,
          entityType: "post",
          entityId: existing.id,
          meta: {
            status: currentStatus,
            changeNote,
            revisionId,
          },
        });
      });
      return successResult("save_revision", currentStatus, { revisionId });
    }

    if (input.action === "restore_revision") {
      if (!canRestoreWorkflowRevision(actor, { authorId: existing.authorId, status: currentStatus })) {
        return failure("forbidden");
      }
      const revisionId = text(input.revisionId);
      if (!revisionId) return failure("invalid_input", { fieldErrors: fieldError("revisionId", "Thiếu mã phiên bản cần khôi phục.") });

      const revisionRows = await db
        .select({
          id: postRevisions.id,
          snapshotJson: postRevisions.snapshotJson,
          createdAt: postRevisions.createdAt,
        })
        .from(postRevisions)
        .where(and(eq(postRevisions.id, revisionId), eq(postRevisions.postId, existing.id)))
        .limit(1);
      const revision = revisionRows[0];
      if (!revision) return failure("revision_not_found");

      const rawSnapshot = (revision.snapshotJson ?? {}) as Partial<PostRevisionSnapshot>;
      let compiled: ReturnType<typeof compileTiptapContent>;
      try {
        compiled = compileTiptapContent(rawSnapshot.content_json);
      } catch (error) {
        if (error instanceof TiptapValidationError) return failure("invalid_content");
        throw error;
      }

      const title = text(rawSnapshot.title) || existing.title;
      const dek = text(rawSnapshot.dek);
      const excerpt = text(rawSnapshot.excerpt) || compiled.autoExcerpt;
      const seoTitle = normalizeNullableText(rawSnapshot.seo_title);
      const seoDescription = normalizeNullableText(rawSnapshot.seo_description);
      const focusKeyword = normalizeNullableText(rawSnapshot.focus_keyword);
      const secondaryKeywords = normalizeKeywordList(rawSnapshot.secondary_keywords);
      const canonicalUrl = normalizeNullableText(rawSnapshot.canonical_url);
      const noindex = Boolean(rawSnapshot.noindex);
      const keyTakeaways = normalizeTakeaways(rawSnapshot.key_takeaways);
      const faq = normalizeFaq(rawSnapshot.faq);
      const sources = normalizeSourcesForSnapshot(rawSnapshot.sources);
      const snapshotToc = normalizeToc(rawSnapshot.toc);
      const toc = compiled.toc.length > 0 ? compiled.toc : snapshotToc;

      const wantedMediaIds = [
        ...new Set(
          [rawSnapshot.cover_media_id, rawSnapshot.og_media_id].filter(
            (value): value is string => typeof value === "string" && value.trim().length > 0,
          ),
        ),
      ];
      let validMediaIds: ReadonlySet<string> = new Set();
      if (wantedMediaIds.length > 0) {
        const mediaRows = await db
          .select({ id: media.id })
          .from(media)
          .where(and(inArray(media.id, wantedMediaIds), eq(media.status, "active")))
          .limit(wantedMediaIds.length);
        validMediaIds = new Set(mediaRows.map((row) => row.id));
      }
      const coverMediaId =
        typeof rawSnapshot.cover_media_id === "string" && validMediaIds.has(rawSnapshot.cover_media_id)
          ? rawSnapshot.cover_media_id
          : null;
      const ogMediaId =
        typeof rawSnapshot.og_media_id === "string" && validMediaIds.has(rawSnapshot.og_media_id)
          ? rawSnapshot.og_media_id
          : null;

      const searchText = normalizeSearchText(`${title} ${dek} ${compiled.contentText}`);
      const isEditor = can(actor, "post:edit_any");
      const preRestoreSnapshot = buildRevisionSnapshot(existing);
      const restoredSnapshot: PostRevisionSnapshot = {
        slug: existing.slug,
        title,
        dek,
        excerpt,
        content_json: compiled.doc,
        content_html: compiled.html,
        content_text: compiled.contentText,
        toc,
        seo_title: seoTitle,
        seo_description: seoDescription,
        focus_keyword: focusKeyword,
        secondary_keywords: secondaryKeywords,
        canonical_url: canonicalUrl,
        noindex,
        cover_media_id: coverMediaId,
        og_media_id: ogMediaId,
        key_takeaways: keyTakeaways,
        faq,
        sources,
      };

      let newRevisionId = "";
      await db.transaction(async (tx) => {
        // Lưu trạng thái hiện tại thành phiên bản mới trước khi ghi đè nội dung.
        await tx.insert(postRevisions).values({
          postId: existing.id,
          editorId: actor.id,
          snapshotJson: preRestoreSnapshot,
          changeNote: STUDIO_AUTO_REVISION_NOTES.restore_before,
          createdAt: now,
        });

        const updatedRows = await tx
          .update(posts)
          .set({
            title,
            dek,
            excerpt,
            contentJson: compiled.doc,
            contentHtml: compiled.html,
            contentText: compiled.contentText,
            toc,
            readingMinutes: compiled.readingMinutes,
            searchText,
            seoTitle,
            seoDescription,
            focusKeyword,
            secondaryKeywords,
            canonicalUrl,
            noindex,
            coverMediaId,
            ogMediaId,
            keyTakeaways,
            faq,
            sources,
            contentUpdatedAt: now,
            updatedAt: now,
            contentVersion: sql`${posts.contentVersion} + 1`,
            ...(isEditor ? { editorId: actor.id } : {}),
          })
          .where(and(eq(posts.id, existing.id), eq(posts.status, currentStatus)))
          .returning({ id: posts.id });
        if (updatedRows.length === 0) throw new WorkflowConflictError();

        const restoredRows = await tx
          .insert(postRevisions)
          .values({
            postId: existing.id,
            editorId: actor.id,
            snapshotJson: restoredSnapshot,
            changeNote: STUDIO_AUTO_REVISION_NOTES.restore_after,
            createdAt: now,
          })
          .returning({ id: postRevisions.id });
        newRevisionId = restoredRows[0]?.id ?? "";

        await tx.insert(auditLogs).values({
          actorId: actor.id,
          action: AUDIT_ACTIONS.restore_revision,
          entityType: "post",
          entityId: existing.id,
          meta: {
            fromStatus: currentStatus,
            restoredRevisionId: revision.id,
            newRevisionId,
          },
        });
      });

      if (currentStatus === "published") {
        try {
          revalidateAfterPostChange({ postId: existing.id, slug: existing.slug });
        } catch (error) {
          logMutationError("workflow restore revalidate", error);
        }
      }

      return successResult("restore_revision", currentStatus, { revisionId: newRevisionId });
    }

    // Bước chuyển trạng thái.
    const action: StudioWorkflowTransitionAction = input.action;
    const nextStatus = resolveWorkflowTransition(currentStatus, action);
    if (!nextStatus) {
      return failure("invalid_transition", {
        message: `Không thể chuyển bài từ trạng thái “${POST_STATUS_LABELS[currentStatus]}” bằng thao tác này.`,
      });
    }
    if (!canPerformWorkflowTransition(actor, { authorId: existing.authorId, status: currentStatus }, action)) {
      return failure("forbidden");
    }

    if (action === "request_changes" && !rawNote) {
      return failure("invalid_input", {
        message: "Vui lòng nhập phản hồi biên tập để tác giả biết cần sửa gì.",
        fieldErrors: fieldError(
          "note",
          "Vui lòng nhập phản hồi biên tập để tác giả biết cần sửa gì.",
        ),
      });
    }

    let scheduleDate: Date | null = null;
    let scheduleLocal = "";
    if (action === "schedule") {
      const validation = validateWorkflowSchedule(input.scheduledForLocal ?? "", now);
      if (!validation.ok) {
        return failure("invalid_schedule", {
          message: validation.message,
          fieldErrors: fieldError("scheduledForLocal", validation.message),
        });
      }
      scheduleDate = validation.date;
      scheduleLocal = validation.scheduledForLocal;
    }

    if (action === "publish" || action === "schedule") {
      const evaluation = evaluateRowReadiness(existing, now);
      if (!evaluation.publishReady) {
        const labels = evaluation.blocking.map((item) => item.label);
        return failure("not_ready", {
          message: `Chưa thể ${
            action === "publish" ? "xuất bản" : "lên lịch xuất bản"
          }: còn ${labels.length} mục bắt buộc chưa đạt (${labels.join("; ")}).`,
          blocking: labels,
        });
      }
    }

    const isEditor = can(actor, "post:edit_any");
    const updateValues: Record<string, unknown> = {
      status: nextStatus,
      updatedAt: now,
      ...(isEditor ? { editorId: actor.id } : {}),
    };
    let publishedDate: Date | null = null;

    switch (action) {
      case "submit_review":
        updateValues.scheduledFor = null;
        break;
      case "request_changes":
        updateValues.scheduledFor = null;
        break;
      case "schedule":
        updateValues.scheduledFor = scheduleDate;
        break;
      case "publish":
        // Xuất bản luôn đặt thời điểm đăng mới tại thời điểm thao tác.
        publishedDate = now;
        updateValues.publishedAt = publishedDate;
        updateValues.scheduledFor = null;
        break;
      case "unpublish":
        // Gỡ khỏi public + xoá mốc xuất bản để lần đăng sau có ngày mới đúng thực tế.
        updateValues.publishedAt = null;
        updateValues.scheduledFor = null;
        break;
      case "archive":
        updateValues.scheduledFor = null;
        break;
    }

    let snapshotRevisionId: string | undefined;
    const snapshotNeeded = STUDIO_SNAPSHOT_TRANSITION_ACTIONS.has(action);
    const snapshot = snapshotNeeded ? buildRevisionSnapshot(existing) : null;
    const autoNote = snapshotNeeded ? TRANSITION_SNAPSHOT_NOTES[action] ?? null : null;

    await db.transaction(async (tx) => {
      if (snapshot && autoNote) {
        const inserted = await tx
          .insert(postRevisions)
          .values({
            postId: existing.id,
            editorId: actor.id,
            snapshotJson: snapshot,
            changeNote: autoNote,
            createdAt: now,
          })
          .returning({ id: postRevisions.id });
        snapshotRevisionId = inserted[0]?.id;
      }

      const updatedRows = await tx
        .update(posts)
        .set(updateValues)
        .where(and(eq(posts.id, existing.id), eq(posts.status, currentStatus)))
        .returning({ id: posts.id });
      if (updatedRows.length === 0) throw new WorkflowConflictError();

      const meta: Record<string, unknown> = {
        from: currentStatus,
        to: nextStatus,
      };
      if (NOTE_BEARING_ACTIONS.has(action) && rawNote) meta.note = rawNote;
      if (action === "schedule" && scheduleDate) meta.scheduledFor = toSiteIsoString(scheduleDate);
      if (snapshotRevisionId) meta.revisionId = snapshotRevisionId;

      await tx.insert(auditLogs).values({
        actorId: actor.id,
        action: AUDIT_ACTIONS[action],
        entityType: "post",
        entityId: existing.id,
        meta,
      });
    });

    if (currentStatus === "published" || nextStatus === "published") {
      try {
        revalidateAfterPostChange({ postId: existing.id, slug: existing.slug });
      } catch (error) {
        logMutationError("workflow revalidate", error);
      }
    }

    const canEditAfter = can(actor, "post:edit", {
      ownerId: existing.authorId,
      status: nextStatus,
    });
    return successResult(action, nextStatus, {
      ...(action === "schedule" && scheduleLocal ? { scheduledForLocal: scheduleLocal } : {}),
      ...(action === "publish" && publishedDate
        ? { publishedAtIso: toSiteIsoString(publishedDate) }
        : {}),
      ...(snapshotRevisionId ? { revisionId: snapshotRevisionId } : {}),
      ...(!canEditAfter ? { redirectTo: buildStudioPostsWorkflowNoticeHref(action) } : {}),
    });
  } catch (error) {
    if (error instanceof WorkflowConflictError) {
      return failure("invalid_transition", {
        message: "Trạng thái bài đã thay đổi ở nơi khác. Tải lại trang rồi thử lại nhé.",
      });
    }
    logMutationError("workflow", error);
    return failure("db_error");
  }
}
