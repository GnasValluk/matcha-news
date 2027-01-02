/**
 * Seed dữ liệu Phase 2 (P2-01 + P2-02).
 *
 * Chạy: pnpm db:seed (nạp .env.local qua --env-file-if-exists).
 * Idempotent: upsert theo khoá tự nhiên (auth.users.id, profiles.id,
 * media.storage_path, categories.slug, tags.slug, posts.slug) rồi đồng bộ
 * post_tags và đúng một bản post_revisions mẫu cho mỗi bài.
 *
 * Toàn bộ nội dung mẫu nằm ở src/content/seed/, được đánh dấu rõ là bài mẫu,
 * noindex + không vào trending, không có nguồn/FAQ bịa đặt.
 */
import { statSync } from "node:fs";
import path from "node:path";
import { and, count, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { buildSampleSeed } from "../content/seed/build.ts";
import { SAMPLE_EDITOR_KEY } from "../content/seed/authors.ts";
import { getServerEnv } from "../lib/env.ts";
import {
  categories,
  media,
  postRevisions,
  postTags,
  posts,
  profiles,
  siteSettings,
  tags,
} from "./schema.ts";

const env = getServerEnv();
const host = new URL(env.DATABASE_URL).host;
const publicDir = path.resolve(process.cwd(), "public");

function assetSize(publicUrl: string): number {
  return statSync(path.join(publicDir, publicUrl.replace(/^\/+/, ""))).size;
}

const build = buildSampleSeed({ sizeBytes: assetSize });
const editor = build.authors.find((author) => author.key === SAMPLE_EDITOR_KEY);
if (!editor) throw new Error("Missing sample editor profile");

const authorById = new Map(build.authors.map((author) => [author.key, author]));

const client = postgres(env.DATABASE_URL, {
  prepare: false,
  max: 1,
  idle_timeout: 20,
  connect_timeout: 15,
});

try {
  const db = drizzle(client);

  const summary = await db.transaction(async (tx) => {
    await tx
      .insert(siteSettings)
      .values({
        id: 1,
        siteTitle: "Matcha @ News",
        defaultSeoDescription: "Tin tức ủ chậm. Góc nhìn chín kỹ.",
        contributionsMode: "apply",
      })
      .onConflictDoNothing({ target: siteSettings.id });

    // 1. Tài khoản mẫu: hàng auth.users (email .example, không mật khẩu) để thoả
    //    FK profiles.id → auth.users.id; sau đó upsert hồ sơ với role/bio mẫu.
    for (const author of build.authors) {
      await tx.execute(sql`
        INSERT INTO auth.users (
          id, instance_id, aud, role, email,
          raw_app_meta_data, raw_user_meta_data,
          confirmation_token, recovery_token, email_change_token_new, email_change,
          created_at, updated_at
        ) VALUES (
          ${author.id}::uuid,
          '00000000-0000-0000-0000-000000000000'::uuid,
          'authenticated',
          'authenticated',
          ${author.email},
          ${JSON.stringify({ provider: "email", providers: ["email"] })}::jsonb,
          ${JSON.stringify(author.rawUserMeta)}::jsonb,
          '',
          '',
          '',
          '',
          now(),
          now()
        )
        ON CONFLICT ("id") DO NOTHING
      `);

      const profileValues = {
        username: author.username,
        displayName: author.displayName,
        slug: author.slug,
        role: author.role,
        bio: author.bio,
        expertise: author.expertise,
        socialLinks: {},
      };
      await tx
        .insert(profiles)
        .values({ id: author.id, ...profileValues })
        .onConflictDoUpdate({ target: profiles.id, set: profileValues });
    }

    // 2. Media: cover SVG + OG PNG của bộ minh hoạ P1-08.
    for (const item of build.media) {
      const uploadedBy = authorById.get(item.uploaderKey);
      if (!uploadedBy) throw new Error(`Unknown media uploader "${item.uploaderKey}"`);
      const mediaValues = {
        uploaderId: uploadedBy.id,
        url: item.url,
        width: item.width,
        height: item.height,
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes,
        altText: item.altText,
        caption: item.caption,
        credit: item.credit,
        status: "active" as const,
      };
      await tx
        .insert(media)
        .values({ storagePath: item.storagePath, ...mediaValues })
        .onConflictDoUpdate({ target: media.storagePath, set: mediaValues });
    }

    const mediaRows = await tx.select({ id: media.id, storagePath: media.storagePath }).from(media);
    const mediaIdByPath = new Map(mediaRows.map((row) => [row.storagePath, row.id]));
    const mediaIdByKey = new Map<string, string>();
    for (const item of build.media) {
      const id = mediaIdByPath.get(item.storagePath);
      if (!id) throw new Error(`Media ${item.storagePath} was not persisted`);
      mediaIdByKey.set(item.key, id);
    }
    const requireMediaId = (key: string): string => {
      const id = mediaIdByKey.get(key);
      if (!id) throw new Error(`Missing media key "${key}"`);
      return id;
    };

    // 3. Categories + tags.
    for (const category of build.categories) {
      const categoryValues = {
        name: category.name,
        description: category.description,
        seoTitle: category.seoTitle,
        seoDescription: category.seoDescription,
        coverMediaId: requireMediaId(category.coverKey),
        accentToken: category.accentToken,
        sortOrder: category.sortOrder,
      };
      await tx
        .insert(categories)
        .values({ slug: category.slug, ...categoryValues })
        .onConflictDoUpdate({ target: categories.slug, set: categoryValues });
    }
    const categoryRows = await tx
      .select({ id: categories.id, slug: categories.slug })
      .from(categories);
    const categoryIdBySlug = new Map(categoryRows.map((row) => [row.slug, row.id]));

    for (const tag of build.tags) {
      const tagValues = { name: tag.name, description: tag.description };
      await tx
        .insert(tags)
        .values({ slug: tag.slug, ...tagValues })
        .onConflictDoUpdate({ target: tags.slug, set: tagValues });
    }
    const tagRows = await tx.select({ id: tags.id, slug: tags.slug }).from(tags);
    const tagIdBySlug = new Map(tagRows.map((row) => [row.slug, row.id]));

    // 4. Posts + post_tags + post_revisions.
    let seededPosts = 0;
    for (const post of build.posts) {
      const author = authorById.get(post.authorKey);
      const postEditor = authorById.get(post.editorKey);
      const categoryId = categoryIdBySlug.get(post.categorySlug);
      if (!author) throw new Error(`Post "${post.slug}" has unknown author "${post.authorKey}"`);
      if (!postEditor)
        throw new Error(`Post "${post.slug}" has unknown editor "${post.editorKey}"`);
      if (!categoryId) {
        throw new Error(`Post "${post.slug}" has unknown category "${post.categorySlug}"`);
      }

      const coverMediaId = requireMediaId(post.coverKey);
      const ogMediaId = requireMediaId(post.ogKey);

      const postValues = {
        slug: post.slug,
        title: post.title,
        dek: post.dek,
        excerpt: post.excerpt,
        contentJson: post.contentJson,
        contentHtml: post.contentHtml,
        contentText: post.contentText,
        toc: post.toc,
        readingMinutes: post.readingMinutes,
        articleType: post.articleType,
        status: post.status,
        visibility: post.visibility,
        authorId: author.id,
        editorId: postEditor.id,
        primaryCategoryId: categoryId,
        coverMediaId,
        ogMediaId,
        publishedAt: post.publishedAt,
        scheduledFor: null,
        contentUpdatedAt: post.contentUpdatedAt,
        isFeatured: post.isFeatured,
        featuredRank: post.featuredRank,
        editorialRank: post.editorialRank,
        isEvergreen: post.isEvergreen,
        isTrendEligible: post.isTrendEligible,
        qualityMultiplier: post.qualityMultiplier,
        seoTitle: post.seoTitle,
        seoDescription: post.seoDescription,
        focusKeyword: post.focusKeyword,
        secondaryKeywords: post.secondaryKeywords,
        canonicalUrl: null,
        noindex: post.noindex,
        keyTakeaways: post.keyTakeaways,
        faq: [],
        sources: [],
        searchText: post.searchText,
        contentVersion: post.contentVersion,
      };

      const [saved] = await tx
        .insert(posts)
        .values(postValues)
        .onConflictDoUpdate({ target: posts.slug, set: postValues })
        .returning({ id: posts.id });
      if (!saved) throw new Error(`Post "${post.slug}" was not persisted`);

      await tx.delete(postTags).where(eq(postTags.postId, saved.id));
      if (post.tagSlugs.length > 0) {
        const tagLinks = post.tagSlugs.map((tagSlug) => {
          const tagId = tagIdBySlug.get(tagSlug);
          if (!tagId) throw new Error(`Post "${post.slug}" has unknown tag "${tagSlug}"`);
          return { postId: saved.id, tagId };
        });
        await tx.insert(postTags).values(tagLinks).onConflictDoNothing();
      }

      const snapshot = {
        ...post.revisionSnapshot,
        cover_media_id: coverMediaId,
        og_media_id: ogMediaId,
      };
      const [existingRevision] = await tx
        .select({ id: postRevisions.id })
        .from(postRevisions)
        .where(
          and(eq(postRevisions.postId, saved.id), eq(postRevisions.changeNote, post.revisionNote)),
        )
        .limit(1);

      if (existingRevision) {
        await tx
          .update(postRevisions)
          .set({
            editorId: postEditor.id,
            snapshotJson: snapshot,
            changeNote: post.revisionNote,
          })
          .where(eq(postRevisions.id, existingRevision.id));
      } else {
        await tx.insert(postRevisions).values({
          postId: saved.id,
          editorId: postEditor.id,
          snapshotJson: snapshot,
          changeNote: post.revisionNote,
        });
      }
      seededPosts += 1;
    }

    const [profileCount, mediaCount, categoryCount, tagCount, postCount, revisionCount] =
      await Promise.all([
        tx.select({ value: count() }).from(profiles),
        tx.select({ value: count() }).from(media),
        tx.select({ value: count() }).from(categories),
        tx.select({ value: count() }).from(tags),
        tx.select({ value: count() }).from(posts),
        tx.select({ value: count() }).from(postRevisions),
      ]);

    return {
      seededPosts,
      profiles: profileCount[0]?.value ?? 0,
      media: mediaCount[0]?.value ?? 0,
      categories: categoryCount[0]?.value ?? 0,
      tags: tagCount[0]?.value ?? 0,
      posts: postCount[0]?.value ?? 0,
      revisions: revisionCount[0]?.value ?? 0,
    };
  });

  console.log(`[seed] database target: ${host}`);
  console.log(
    `[seed] Đã upsert ${summary.profiles} hồ sơ mẫu, ${summary.media} media, ` +
      `${summary.categories} chuyên mục, ${summary.tags} tag, ${summary.seededPosts} bài mẫu ` +
      `(tổng posts: ${summary.posts}, revisions: ${summary.revisions}).`,
  );
  console.log("[seed] Bài mẫu: đánh dấu rõ là mẫu, noindex, không nguồn bịa đặt.");
} finally {
  await client.end({ timeout: 5 });
}
