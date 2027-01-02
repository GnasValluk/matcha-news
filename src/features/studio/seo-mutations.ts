/**
 * Ghi cấu hình SEO + slug + lịch xuất bản dự kiến cho bài viết (P3-06, server-only).
 *
 * - Luôn kiểm tra lại quyền ở server (`post:edit`; riêng lên lịch cần thêm
 *   `post:publish`) — không tin bất kỳ trường quyền nào từ client.
 * - Không nhận `status`/`authorId`/`contentJson`: nội dung vẫn do autosave P3-04
 *   quản lý qua `content_version`. Ở P3-06 lịch chỉ lưu ý định (`scheduled_for`),
 *   chưa đổi trạng thái; nút xuất bản/cron thuộc P3-07/P3-09.
 * - Đổi slug bài đã từng xuất bản → tự ghi redirect 301 trong `seo_redirects`,
 *   đồng thời gộp chuỗi redirect cũ để tránh vòng lặp; xoá redirect trùng slug
 *   mới để slug mới phục vụ nội dung thật.
 * - Lên lịch chỉ được lưu khi checklist HARD đạt (`publishReady`) — dùng chung
 *   `evaluateSeoChecklist()` với UI và P3-07.
 * - Ghi bài + redirect + audit log trong một transaction; lỗi DB chỉ log tên lỗi.
 */
import { and, eq, inArray, ne } from "drizzle-orm";
import { getDb } from "@/db";
import {
  auditLogs,
  categories,
  media,
  posts,
  profiles,
  seoRedirects,
  type FaqEntry,
  type KeyTakeaway,
  type SourceEntry,
} from "@/db/schema";
import { can, type AuthActor } from "@/features/auth/permissions";
import { revalidateAfterPostChange } from "@/features/seo/revalidate";
import {
  formatSiteDateTimeLocal,
  getCurrentDate,
  parseDateOrNull,
  parseSiteDateOnly,
  parseSiteDateTimeLocal,
  toSiteIsoString,
} from "@/lib/date";
import { normalizeCanonicalUrl } from "@/lib/seo/url";
import { isValidSlug, MAX_SLUG_LENGTH } from "@/lib/slug";
import { isStudioPostId } from "./editor-model";
import {
  evaluateSeoChecklist,
  SEO_KEY_TAKEAWAYS_MAX,
  SEO_SECONDARY_KEYWORDS_MAX,
} from "./seo-model";
import { isPostStatus } from "./status";
import {
  STUDIO_SEO_SCHEDULE_MAX_DAYS,
  type StudioSeoFaq,
  type StudioSeoField,
  type StudioSeoNormalizedValues,
  type StudioSeoSaveRequest,
  type StudioSeoSaveResult,
  type StudioSeoSource,
} from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

function logMutationError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[studio] ${scope} failed (${name}); returning safe error.`);
}

function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 3 && current && typeof current === "object"; depth += 1) {
    const record = current as { code?: unknown; cause?: unknown };
    if (record.code === "23505") return true;
    current = record.cause;
  }
  return false;
}

function fieldError(field: StudioSeoField, message: string): Partial<Record<StudioSeoField, string>> {
  return { [field]: message };
}

interface MediaCheckRow {
  id: string;
  url: string | null;
  altText: string | null;
  status: string;
  mimeType: string;
  uploaderId: string;
}

export async function saveStudioPostSeo(
  actor: AuthActor,
  input: StudioSeoSaveRequest,
): Promise<StudioSeoSaveResult> {
  if (!isStudioPostId(input.postId)) return { ok: false, error: "invalid_input" };

  const rawSlug = input.slug.trim();
  if (!isValidSlug(rawSlug, { maxLength: MAX_SLUG_LENGTH })) {
    return {
      ok: false,
      error: "invalid_input",
      message: "Slug chưa hợp lệ.",
      fieldErrors: fieldError(
        "slug",
        "Slug chỉ gồm chữ thường không dấu, số và gạch nối đơn (ví dụ: ba-phut-cho-mot-tach-matcha).",
      ),
    };
  }
  const rawCanonical = input.canonicalUrl.trim();
  const cleanCanonical = rawCanonical ? normalizeCanonicalUrl(rawCanonical) : "";
  if (rawCanonical && !cleanCanonical) {
    return {
      ok: false,
      error: "invalid_input",
      message: "Canonical không hợp lệ.",
      fieldErrors: fieldError("canonicalUrl", "Canonical phải là URL http(s) hoặc đường dẫn nội bộ bắt đầu bằng /."),
    };
  }
  const canonicalUrl = cleanCanonical ?? "";

  const seoTitle = input.seoTitle.trim();
  const seoDescription = input.seoDescription.trim();
  const focusKeyword = input.focusKeyword.trim();
  const secondaryKeywords: string[] = [];
  const seenKeywords = new Set<string>();
  for (const raw of input.secondaryKeywords) {
    const keyword = raw.trim();
    if (!keyword) continue;
    const key = keyword.toLocaleLowerCase("vi-VN");
    if (seenKeywords.has(key)) continue;
    seenKeywords.add(key);
    secondaryKeywords.push(keyword);
    if (secondaryKeywords.length >= SEO_SECONDARY_KEYWORDS_MAX) break;
  }
  const keyTakeaways = input.keyTakeaways
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, SEO_KEY_TAKEAWAYS_MAX);

  const normalizedSources: StudioSeoSource[] = [];
  const sourceValues: SourceEntry[] = [];
  for (const raw of input.sources) {
    const source: StudioSeoSource = {
      title: raw.title.trim(),
      url: raw.url.trim(),
      publisher: raw.publisher.trim(),
      accessedAt: raw.accessedAt.trim(),
    };
    if (!source.title && !source.url && !source.publisher && !source.accessedAt) continue;
    if (source.accessedAt) {
      const parsedDate = parseSiteDateOnly(source.accessedAt);
      if (!parsedDate) {
        return {
          ok: false,
          error: "invalid_input",
          message: "Ngày truy cập nguồn không hợp lệ.",
          fieldErrors: fieldError("sources", "Ngày truy cập nguồn phải có dạng YYYY-MM-DD và là ngày hợp lệ."),
        };
      }
      sourceValues.push({
        title: source.title,
        url: source.url,
        ...(source.publisher ? { publisher: source.publisher } : {}),
        accessed_at: toSiteIsoString(parsedDate),
      });
    } else {
      sourceValues.push({
        title: source.title,
        url: source.url,
        ...(source.publisher ? { publisher: source.publisher } : {}),
      });
    }
    normalizedSources.push(source);
  }

  const normalizedFaq: StudioSeoFaq[] = [];
  const faqValues: FaqEntry[] = [];
  for (const raw of input.faq) {
    const entry: StudioSeoFaq = {
      question: raw.question.trim(),
      answer: raw.answer.trim(),
    };
    if (!entry.question && !entry.answer) continue;
    if (!entry.question || !entry.answer) {
      return {
        ok: false,
        error: "invalid_input",
        message: "Mỗi câu hỏi thường gặp cần đủ câu hỏi và câu trả lời.",
        fieldErrors: fieldError("faq", "Mỗi câu hỏi thường gặp cần đủ câu hỏi và câu trả lời."),
      };
    }
    normalizedFaq.push(entry);
    faqValues.push({ question: entry.question, answer: entry.answer });
  }

  const coverMediaId = input.coverMediaId.trim();
  const ogMediaId = input.ogMediaId.trim();
  const scheduledRaw = input.scheduledForLocal.trim();

  try {
    const db = getDb();
    const existingRows = await db
      .select({
        id: posts.id,
        slug: posts.slug,
        title: posts.title,
        dek: posts.dek,
        excerpt: posts.excerpt,
        status: posts.status,
        authorId: posts.authorId,
        primaryCategoryId: posts.primaryCategoryId,
        contentJson: posts.contentJson,
        publishedAt: posts.publishedAt,
        scheduledFor: posts.scheduledFor,
        updatedAt: posts.updatedAt,
        categorySlug: categories.slug,
        authorName: profiles.displayName,
        authorBio: profiles.bio,
      })
      .from(posts)
      .innerJoin(categories, eq(posts.primaryCategoryId, categories.id))
      .leftJoin(profiles, eq(posts.authorId, profiles.id))
      .where(eq(posts.id, input.postId))
      .limit(1);

    const existing = existingRows[0];
    if (!existing || !isPostStatus(existing.status)) return { ok: false, error: "not_found" };
    if (!can(actor, "post:edit", { ownerId: existing.authorId, status: existing.status })) {
      return { ok: false, error: "forbidden" };
    }

    const wantedMediaIds = [...new Set([coverMediaId, ogMediaId].filter(Boolean))];
    const mediaRows: MediaCheckRow[] =
      wantedMediaIds.length > 0
        ? await db
            .select({
              id: media.id,
              url: media.url,
              altText: media.altText,
              status: media.status,
              mimeType: media.mimeType,
              uploaderId: media.uploaderId,
            })
            .from(media)
            .where(inArray(media.id, wantedMediaIds))
            .limit(wantedMediaIds.length)
        : [];
    const mediaById = new Map<string, MediaCheckRow>();
    for (const row of mediaRows) mediaById.set(row.id, row);

    const isUsableImage = (id: string): MediaCheckRow | null => {
      const row = mediaById.get(id);
      if (!row) return null;
      if (row.status !== "active") return null;
      if (!row.mimeType.startsWith("image/")) return null;
      if (!can(actor, "media:view", { ownerId: row.uploaderId })) return null;
      return row;
    };

    const coverRow = coverMediaId ? isUsableImage(coverMediaId) : null;
    if (coverMediaId && !coverRow) {
      return {
        ok: false,
        error: "invalid_media",
        message: "Ảnh bìa đã chọn không hợp lệ hoặc không còn hoạt động.",
        fieldErrors: fieldError("coverMediaId", "Ảnh bìa đã chọn không hợp lệ hoặc không còn hoạt động."),
      };
    }
    const ogRow = ogMediaId ? isUsableImage(ogMediaId) : null;
    if (ogMediaId && !ogRow) {
      return {
        ok: false,
        error: "invalid_media",
        message: "Ảnh OG đã chọn không hợp lệ hoặc không còn hoạt động.",
        fieldErrors: fieldError("ogMediaId", "Ảnh OG đã chọn không hợp lệ hoặc không còn hoạt động."),
      };
    }

    const now = getCurrentDate();
    const existingScheduleDate = existing.scheduledFor ? parseDateOrNull(existing.scheduledFor) : null;
    const existingScheduleLocal = existingScheduleDate
      ? formatSiteDateTimeLocal(existingScheduleDate)
      : "";
    const scheduleUnchanged = scheduledRaw === existingScheduleLocal;
    // P3-07: bài đang `scheduled` phải luôn có `scheduled_for` — không xoá trống qua form SEO.
    if (!scheduledRaw && existing.status === "scheduled") {
      return {
        ok: false,
        error: "invalid_schedule",
        message:
          "Bài đang ở trạng thái Đã lên lịch — hãy chọn thời gian xuất bản mới hoặc dùng thao tác Lưu trữ trong khối quy trình xuất bản.",
        fieldErrors: fieldError(
          "scheduledFor",
          "Bài đang lên lịch cần giữ thời gian xuất bản.",
        ),
      };
    }
    let scheduledDate: Date | null = null;
    if (scheduledRaw) {
      const parsedSchedule = parseSiteDateTimeLocal(scheduledRaw);
      if (!parsedSchedule) {
        return {
          ok: false,
          error: "invalid_schedule",
          message: "Lịch xuất bản không hợp lệ.",
          fieldErrors: fieldError(
            "scheduledFor",
            "Lịch xuất bản phải theo dạng YYYY-MM-DDTHH:mm (giờ Việt Nam) và là thời điểm hợp lệ.",
          ),
        };
      }
      scheduledDate = parsedSchedule;

      if (!scheduleUnchanged) {
        if (existing.status === "published") {
          return {
            ok: false,
            error: "invalid_schedule",
            message: "Bài đã xuất bản nên không thể đặt lịch xuất bản mới.",
            fieldErrors: fieldError("scheduledFor", "Bài đã xuất bản — không cần đặt lịch xuất bản."),
          };
        }
        if (parsedSchedule.getTime() <= now.getTime()) {
          return {
            ok: false,
            error: "invalid_schedule",
            message: "Thời gian lên lịch phải ở tương lai.",
            fieldErrors: fieldError("scheduledFor", "Thời gian lên lịch phải ở tương lai."),
          };
        }
        if (parsedSchedule.getTime() > now.getTime() + STUDIO_SEO_SCHEDULE_MAX_DAYS * DAY_MS) {
          return {
            ok: false,
            error: "invalid_schedule",
            message: `Chỉ có thể lên lịch trong vòng ${STUDIO_SEO_SCHEDULE_MAX_DAYS} ngày tới.`,
            fieldErrors: fieldError(
              "scheduledFor",
              `Chỉ có thể lên lịch trong vòng ${STUDIO_SEO_SCHEDULE_MAX_DAYS} ngày tới.`,
            ),
          };
        }
        if (!can(actor, "post:publish", { ownerId: existing.authorId, status: existing.status })) {
          return {
            ok: false,
            error: "schedule_forbidden",
            message: "Bạn không đủ quyền lên lịch xuất bản bài viết này.",
          };
        }
        const evaluation = evaluateSeoChecklist({
          title: existing.title,
          dek: existing.dek,
          excerpt: existing.excerpt,
          slug: rawSlug,
          seoTitle,
          seoDescription,
          focusKeyword,
          secondaryKeywords,
          canonicalUrl,
          noindex: input.noindex,
          articleType: input.articleType,
          keyTakeaways,
          sources: normalizedSources,
          faq: normalizedFaq,
          cover: coverRow ? { url: coverRow.url ?? "", altText: coverRow.altText ?? "" } : null,
          og: ogRow ? { url: ogRow.url ?? "", altText: ogRow.altText ?? "" } : null,
          authorName: existing.authorName ?? null,
          authorBio: existing.authorBio ?? "",
          updatedAtIso: toSiteIsoString(now),
          categorySlug: existing.categorySlug,
          contentJson: existing.contentJson,
        });
        if (!evaluation.publishReady) {
          const blocking = evaluation.blocking.map((item) => item.id);
          const labels = evaluation.blocking.map((item) => item.label);
          return {
            ok: false,
            error: "not_ready",
            message: `Chưa thể lên lịch xuất bản: còn ${blocking.length} mục bắt buộc chưa đạt (${labels.join("; ")}).`,
            blocking,
          };
        }
      }
    }

    const previousSlug = existing.slug;
    const slugChanged = rawSlug !== previousSlug;
    if (slugChanged) {
      const takenRows = await db
        .select({ id: posts.id })
        .from(posts)
        .where(and(eq(posts.slug, rawSlug), ne(posts.id, input.postId)))
        .limit(1);
      if (takenRows.length > 0) {
        return {
          ok: false,
          error: "slug_taken",
          message: "Slug này đã được dùng cho bài viết khác.",
          fieldErrors: fieldError("slug", "Slug này đã được dùng cho bài viết khác."),
        };
      }
    }

    const wasPublished = existing.status === "published" || existing.publishedAt !== null;
    const shouldCreateRedirect = slugChanged && wasPublished;
    const oldPath = `/bai-viet/${previousSlug}`;
    const newPath = `/bai-viet/${rawSlug}`;
    const takeawayValues: KeyTakeaway[] = keyTakeaways.map((item) => ({ text: item }));

    await db.transaction(async (tx) => {
      await tx
        .update(posts)
        .set({
          slug: rawSlug,
          seoTitle: seoTitle || null,
          seoDescription: seoDescription || null,
          focusKeyword: focusKeyword || null,
          secondaryKeywords,
          articleType: input.articleType,
          keyTakeaways: takeawayValues,
          sources: sourceValues,
          faq: faqValues,
          canonicalUrl: canonicalUrl || null,
          noindex: input.noindex,
          coverMediaId: coverMediaId || null,
          ogMediaId: ogMediaId || null,
          scheduledFor: scheduledDate,
          updatedAt: now,
        })
        .where(eq(posts.id, input.postId))
        .returning({ id: posts.id });

      if (shouldCreateRedirect) {
        // Slug mới phải phục vụ nội dung thật: bỏ redirect cũ trỏ vào slug mới.
        await tx.delete(seoRedirects).where(eq(seoRedirects.fromPath, newPath));
        // Gộp chuỗi redirect cũ (… → slug cũ) để trỏ thẳng về slug mới, tránh vòng lặp.
        await tx
          .update(seoRedirects)
          .set({ toPath: newPath })
          .where(eq(seoRedirects.toPath, oldPath));
        await tx
          .insert(seoRedirects)
          .values({
            fromPath: oldPath,
            toPath: newPath,
            statusCode: "301",
            createdBy: actor.id,
            note: "Đổi slug bài viết đã xuất bản",
          })
          .onConflictDoUpdate({
            target: seoRedirects.fromPath,
            set: {
              toPath: newPath,
              statusCode: "301",
              createdBy: actor.id,
              note: "Đổi slug bài viết đã xuất bản",
            },
          });
      }

      await tx.insert(auditLogs).values({
        actorId: actor.id,
        action: "post.seo_update",
        entityType: "post",
        entityId: input.postId,
        meta: {
          slugChanged,
          previousSlug,
          slug: rawSlug,
          redirectCreated: shouldCreateRedirect,
          noindex: input.noindex,
          scheduled: Boolean(scheduledDate),
        },
      });
    });

    if (existing.status === "published") {
      try {
        revalidateAfterPostChange({ postId: input.postId, slug: rawSlug });
        if (shouldCreateRedirect) {
          revalidateAfterPostChange({ postId: input.postId, slug: previousSlug });
        }
      } catch (error) {
        // Revalidate lỗi không được làm client tưởng lưu thất bại (dữ liệu đã ghi).
        logMutationError("seo revalidate", error);
      }
    }

    const normalized: StudioSeoNormalizedValues = {
      slug: rawSlug,
      seoTitle,
      seoDescription,
      focusKeyword,
      secondaryKeywords,
      articleType: input.articleType,
      keyTakeaways,
      sources: normalizedSources,
      faq: normalizedFaq,
      canonicalUrl,
      noindex: input.noindex,
      coverMediaId,
      ogMediaId,
      scheduledForLocal: scheduledDate ? formatSiteDateTimeLocal(scheduledDate) : "",
    };

    return {
      ok: true,
      slug: rawSlug,
      previousSlug,
      slugChanged,
      redirectCreated: shouldCreateRedirect,
      scheduledForLocal: normalized.scheduledForLocal,
      canonicalUrl,
      normalized,
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        ok: false,
        error: "slug_taken",
        message: "Slug này đã được dùng cho bài viết khác.",
        fieldErrors: fieldError("slug", "Slug này đã được dùng cho bài viết khác."),
      };
    }
    logMutationError("seo update", error);
    return { ok: false, error: "db_error" };
  }
}
