/**
 * Ghi dữ liệu cho Studio bài viết (P3-03, server-only).
 * Tạo bản nháp mới luôn qua server: kiểm tra quyền lại, xác thực chuyên mục
 * tồn tại, tự sinh slug ASCII kebab-case duy nhất và luôn ghi `status = draft`.
 * Không bao giờ xuất bản hay nhận `author_id`/`status` từ client.
 */
import { eq, like } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, posts } from "@/db/schema";
import { can, type AuthActor } from "@/features/auth/permissions";
import { normalizeSearchText } from "@/lib/search/normalize";
import { ensureUniqueSlug, FALLBACK_SLUG, toSlug } from "@/lib/slug";
import type { NewStudioPostInput } from "./post-schemas";
import { STUDIO_NEW_POST_SLUG_MAX } from "./types";

export type CreateStudioDraftResult =
  | { ok: true; post: { id: string; slug: string; title: string } }
  | { ok: false; error: "forbidden" | "category_not_found" | "db_error" };

const SLUG_RETRY_ATTEMPTS = 3;

function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 3 && current && typeof current === "object"; depth += 1) {
    const record = current as { code?: unknown; cause?: unknown };
    if (record.code === "23505") return true;
    current = record.cause;
  }
  return false;
}

function logMutationError(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[studio] ${scope} failed (${name}); returning safe error.`);
}

export async function createStudioDraft(
  actor: AuthActor,
  input: NewStudioPostInput,
): Promise<CreateStudioDraftResult> {
  if (!can(actor, "post:create")) return { ok: false, error: "forbidden" };

  try {
    const db = getDb();
    const categoryRows = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.id, input.categoryId))
      .limit(1);
    if (categoryRows.length === 0) return { ok: false, error: "category_not_found" };

    const baseSlug =
      input.slug ||
      toSlug(input.title, { maxLength: STUDIO_NEW_POST_SLUG_MAX }) ||
      FALLBACK_SLUG;
    const values = {
      title: input.title,
      dek: input.dek,
      primaryCategoryId: input.categoryId,
      authorId: actor.id,
      status: "draft" as const,
      visibility: "public" as const,
      articleType: "explainer" as const,
      searchText: normalizeSearchText(`${input.title} ${input.dek}`),
    };

    for (let attempt = 1; attempt <= SLUG_RETRY_ATTEMPTS; attempt += 1) {
      const takenRows = await db
        .select({ slug: posts.slug })
        .from(posts)
        .where(like(posts.slug, `${baseSlug}%`));
      const taken = new Set(takenRows.map((row) => row.slug));
      const slug = ensureUniqueSlug(baseSlug, (candidate) => taken.has(candidate), {
        maxLength: STUDIO_NEW_POST_SLUG_MAX,
      });

      try {
        const created = await db
          .insert(posts)
          .values({ slug, ...values })
          .returning({ id: posts.id, slug: posts.slug, title: posts.title });
        const row = created[0];
        if (!row) throw new Error("insert did not return a row");
        return { ok: true, post: { id: row.id, slug: row.slug, title: row.title } };
      } catch (error) {
        // Hai bài tạo gần nhau có thể đụng slug ngay lúc ghi — thử lại với slug kế tiếp.
        if (isUniqueViolation(error) && attempt < SLUG_RETRY_ATTEMPTS) continue;
        throw error;
      }
    }
    return { ok: false, error: "db_error" };
  } catch (error) {
    logMutationError("create draft", error);
    return { ok: false, error: "db_error" };
  }
}
