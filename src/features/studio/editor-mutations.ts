/**
 * Ghi nội dung bài viết từ trình soạn thảo (P3-04, server-only).
 *
 * Luồng lưu theo docs/03-ARCHITECTURE.md §8.2:
 * - Không bao giờ nhận `content_html`/`status`/`author_id` từ client.
 * - Server tự compile lại từ Tiptap JSON qua `compileTiptapContent()` rồi mới
 *   ghi HTML/TOC/plain text/reading time/search_text.
 * - Lạc quan theo `content_version`: nếu phiên bản hiện tại khác
 *   `expectedVersion` thì không ghi đè, trả `conflict` kèm phiên bản mới.
 * - Bài đã xuất bản: sau khi lưu gọi revalidate các bề mặt SEO (lỗi revalidate
 *   không phá kết quả lưu).
 */
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { posts } from "@/db/schema";
import { can, type AuthActor } from "@/features/auth/permissions";
import { getCurrentDate } from "@/lib/date";
import { compileTiptapContent } from "@/lib/editor/compile";
import { TiptapValidationError } from "@/lib/editor/schema";
import { normalizeSearchText } from "@/lib/search/normalize";
import { revalidateAfterPostChange } from "@/features/seo/revalidate";
import { isStudioPostId } from "./editor-model";
import { isPostStatus } from "./status";
import type { StudioAutosaveRequest, StudioAutosaveResult } from "./types";

function logMutationError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[studio] ${scope} failed (${name}); returning safe error.`);
}

/** Lưu nội dung bài (tiêu đề/mô tả ngắn/JSON) rồi tự compile HTML ở server. */
export async function saveStudioPostDraft(
  actor: AuthActor,
  input: StudioAutosaveRequest,
): Promise<StudioAutosaveResult> {
  if (!isStudioPostId(input.postId)) return { ok: false, error: "invalid_input" };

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
        contentVersion: posts.contentVersion,
      })
      .from(posts)
      .where(eq(posts.id, input.postId))
      .limit(1);

    const existing = existingRows[0];
    if (!existing || !isPostStatus(existing.status)) return { ok: false, error: "not_found" };
    if (!can(actor, "post:edit", { ownerId: existing.authorId, status: existing.status })) {
      return { ok: false, error: "forbidden" };
    }

    let compiled;
    try {
      compiled = compileTiptapContent(input.contentJson);
    } catch (error) {
      if (error instanceof TiptapValidationError) {
        return { ok: false, error: "invalid_content" };
      }
      throw error;
    }

    const titleInput = input.title?.trim() ?? "";
    const nextTitle = titleInput || existing.title;
    const nextDek = input.dek !== undefined ? input.dek.trim() : existing.dek;
    const nextExcerpt = existing.excerpt.trim() ? existing.excerpt : compiled.autoExcerpt;
    const searchText = normalizeSearchText(`${nextTitle} ${nextDek} ${compiled.contentText}`);
    const now = getCurrentDate();

    const updatedRows = await db
      .update(posts)
      .set({
        title: nextTitle,
        dek: nextDek,
        excerpt: nextExcerpt,
        contentJson: compiled.doc,
        contentHtml: compiled.html,
        contentText: compiled.contentText,
        toc: compiled.toc,
        readingMinutes: compiled.readingMinutes,
        searchText,
        contentUpdatedAt: now,
        updatedAt: now,
        contentVersion: sql`${posts.contentVersion} + 1`,
      })
      .where(
        and(eq(posts.id, input.postId), eq(posts.contentVersion, input.expectedVersion)),
      )
      .returning({ contentVersion: posts.contentVersion });

    const updated = updatedRows[0];
    if (!updated) {
      const currentRows = await db
        .select({ status: posts.status, authorId: posts.authorId, contentVersion: posts.contentVersion })
        .from(posts)
        .where(eq(posts.id, input.postId))
        .limit(1);
      const current = currentRows[0];
      if (!current || !isPostStatus(current.status)) return { ok: false, error: "not_found" };
      if (!can(actor, "post:edit", { ownerId: current.authorId, status: current.status })) {
        return { ok: false, error: "forbidden" };
      }
      return { ok: false, error: "conflict", currentVersion: current.contentVersion };
    }

    const savedVersion = updated.contentVersion;
    if (existing.status === "published") {
      try {
        revalidateAfterPostChange({ postId: existing.id, slug: existing.slug });
      } catch (error) {
        // Revalidate lỗi không được làm client tưởng lưu thất bại (dữ liệu đã ghi).
        logMutationError("autosave revalidate", error);
      }
    }

    return {
      ok: true,
      version: savedVersion,
      savedAt: now.toISOString(),
      readingMinutes: compiled.readingMinutes,
      wordCount: compiled.wordCount,
    };
  } catch (error) {
    logMutationError("autosave", error);
    return { ok: false, error: "db_error" };
  }
}
