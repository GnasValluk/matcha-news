/**
 * Nguồn sự thật duy nhất cho schema database (Drizzle).
 *
 * Phase 2 — core content: profiles, media, categories, tags, posts, post_tags,
 * post_revisions, seo_redirects, site_settings, audit_logs.
 * P3-08 — cổng cộng tác viên: contributor_applications (+ enum application_status).
 * RLS, trigger `updated_at`, trigger `handle_new_user`, FK vòng
 * `profiles.avatar_media_id → media.id` và trigger `search_document` nằm trong
 * migration thủ công `drizzle/0002_rls_and_triggers.sql` (drizzle-kit không
 * biểu diễn được policy/trigger); RLS cho contributor_applications ở
 * `drizzle/0004_contributor_applications_rls.sql`.
 *
 * Quy ước:
 * - Mọi thời gian lưu UTC (`timestamptz`); hiển thị theo `Asia/Ho_Chi_Minh` ở tầng UI.
 * - Slug là ASCII kebab-case (ràng buộc CHECK ở DB).
 * - Ghi dữ liệu chỉ qua server (role postgres/service_role); RLS chặn client đọc/ghi trái phép.
 */
import { sql, type SQLWrapper } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* -------------------------------------------------------------------------- */
/* Enums                                                                      */
/* -------------------------------------------------------------------------- */

export const userRoleEnum = pgEnum("user_role", [
  "reader",
  "contributor",
  "author",
  "editor",
  "admin",
]);

export const postStatusEnum = pgEnum("post_status", [
  "draft",
  "in_review",
  "changes_requested",
  "scheduled",
  "published",
  "archived",
]);

export const postVisibilityEnum = pgEnum("post_visibility", ["public", "unlisted", "private"]);

export const articleTypeEnum = pgEnum("article_type", [
  "news",
  "explainer",
  "feature",
  "opinion",
  "radar",
  "evergreen",
]);

export const mediaStatusEnum = pgEnum("media_status", ["active", "archived"]);

export const redirectStatusEnum = pgEnum("redirect_status", ["301", "308"]);

export const contributionsModeEnum = pgEnum("contributions_mode", ["off", "invite_only", "apply"]);

export const applicationStatusEnum = pgEnum("application_status", [
  "pending",
  "approved",
  "rejected",
  "withdrawn",
]);

/* -------------------------------------------------------------------------- */
/* Kiểu JSON / cột tuỳ biến                                                   */
/* -------------------------------------------------------------------------- */

export type SocialLinks = {
  facebook?: string;
  x?: string;
  linkedin?: string;
  website?: string;
  threads?: string;
};

export type TocEntry = {
  id: string;
  text: string;
  level: number;
};

export type KeyTakeaway = {
  text: string;
};

export type FaqEntry = {
  question: string;
  answer: string;
};

export type SourceEntry = {
  title: string;
  url: string;
  publisher?: string;
  accessed_at?: string;
};

export type TiptapDoc = {
  type: "doc";
  content?: unknown[];
};

export type PostRevisionSnapshot = {
  slug: string;
  title: string;
  dek: string;
  excerpt: string;
  content_json: TiptapDoc;
  content_html: string;
  content_text: string;
  toc: TocEntry[];
  seo_title: string | null;
  seo_description: string | null;
  focus_keyword: string | null;
  secondary_keywords: string[];
  canonical_url: string | null;
  noindex: boolean;
  cover_media_id: string | null;
  og_media_id: string | null;
  key_takeaways: KeyTakeaway[];
  faq: FaqEntry[];
  sources: SourceEntry[];
};

export type SiteSettingsAnnouncement = {
  text: string;
  href?: string;
  active?: boolean;
};

export type TrendingWeights = {
  views?: number;
  completion?: number;
  shares?: number;
  newsletterClicks?: number;
  recencyHalfLifeHours?: number;
};

/** tsvector là kiểu built-in của Postgres, không có cột dựng sẵn trong Drizzle. */
const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

const emptyTextArray = sql`'{}'::text[]`;
const emptyJsonArray = sql`'[]'::jsonb`;
const emptyJsonObject = sql`'{}'::jsonb`;

/** Slug ASCII kebab-case: chữ thường, số, nối bằng một dấu gạch ngang. */
const slugCheck = (column: SQLWrapper) => sql`${column} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`;

/* -------------------------------------------------------------------------- */
/* profiles — 1-1 với auth.users                                              */
/* -------------------------------------------------------------------------- */

export const profiles = pgTable(
  "profiles",
  {
    // FK → auth.users(id) ON DELETE CASCADE được thêm ở migration 0002.
    id: uuid("id").primaryKey(),
    username: text("username").notNull().unique(),
    displayName: text("display_name").notNull(),
    slug: text("slug").notNull().unique(),
    // FK → media(id) ON DELETE SET NULL được thêm ở migration 0002 (vòng profiles ↔ media).
    avatarMediaId: uuid("avatar_media_id"),
    bio: text("bio"),
    role: userRoleEnum("role").notNull().default("reader"),
    socialLinks: jsonb("social_links").$type<SocialLinks>().notNull().default(emptyJsonObject),
    expertise: text("expertise").array().notNull().default(emptyTextArray),
    ...timestamps,
  },
  (t) => [
    index("profiles_role_idx").on(t.role),
    index("profiles_avatar_media_id_idx").on(t.avatarMediaId),
    check("profiles_slug_format_check", slugCheck(t.slug)),
    check("profiles_username_not_blank_check", sql`length(btrim(${t.username})) > 0`),
  ],
);

/* -------------------------------------------------------------------------- */
/* media                                                                      */
/* -------------------------------------------------------------------------- */

export const media = pgTable(
  "media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    uploaderId: uuid("uploader_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    storagePath: text("storage_path").notNull().unique(),
    url: text("url").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    altText: text("alt_text").notNull().default(""),
    caption: text("caption"),
    credit: text("credit"),
    blurDataUrl: text("blur_data_url"),
    status: mediaStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("media_uploader_id_idx").on(t.uploaderId),
    index("media_status_idx").on(t.status),
    check("media_dimensions_positive_check", sql`${t.width} > 0 AND ${t.height} > 0`),
    check("media_size_bytes_positive_check", sql`${t.sizeBytes} > 0`),
  ],
);

/* -------------------------------------------------------------------------- */
/* categories / tags                                                          */
/* -------------------------------------------------------------------------- */

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description"),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    coverMediaId: uuid("cover_media_id").references(() => media.id, { onDelete: "set null" }),
    accentToken: text("accent_token"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index("categories_sort_order_idx").on(t.sortOrder),
    check("categories_slug_format_check", slugCheck(t.slug)),
    check(
      "categories_accent_token_check",
      sql`${t.accentToken} IS NULL OR ${t.accentToken} IN ('matcha-700', 'matcha-600', 'persimmon-600', 'hojicha-600', 'kinako')`,
    ),
  ],
);

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("tags_slug_format_check", slugCheck(t.slug))],
);

/* -------------------------------------------------------------------------- */
/* posts                                                                      */
/* -------------------------------------------------------------------------- */

export const posts = pgTable(
  "posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    dek: text("dek").notNull().default(""),
    excerpt: text("excerpt").notNull().default(""),
    contentJson: jsonb("content_json")
      .$type<TiptapDoc>()
      .notNull()
      .default(sql`'{"type":"doc","content":[]}'::jsonb`),
    contentHtml: text("content_html").notNull().default(""),
    contentText: text("content_text").notNull().default(""),
    toc: jsonb("toc").$type<TocEntry[]>().notNull().default(emptyJsonArray),
    readingMinutes: smallint("reading_minutes").notNull().default(0),
    articleType: articleTypeEnum("article_type").notNull().default("explainer"),
    status: postStatusEnum("status").notNull().default("draft"),
    visibility: postVisibilityEnum("visibility").notNull().default("public"),
    authorId: uuid("author_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    editorId: uuid("editor_id").references(() => profiles.id, { onDelete: "set null" }),
    primaryCategoryId: uuid("primary_category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    coverMediaId: uuid("cover_media_id").references(() => media.id, { onDelete: "set null" }),
    ogMediaId: uuid("og_media_id").references(() => media.id, { onDelete: "set null" }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    // Chỉ đổi khi nội dung thực chất thay đổi — dùng cho "Cập nhật" + dateModified.
    contentUpdatedAt: timestamp("content_updated_at", { withTimezone: true }),
    isFeatured: boolean("is_featured").notNull().default(false),
    featuredRank: integer("featured_rank"),
    // "Matcha chọn" / biên tập ghim — tách khỏi trending.
    editorialRank: integer("editorial_rank"),
    isEvergreen: boolean("is_evergreen").notNull().default(false),
    isTrendEligible: boolean("is_trend_eligible").notNull().default(true),
    qualityMultiplier: numeric("quality_multiplier", { precision: 4, scale: 2 })
      .notNull()
      .default("1.00"),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    focusKeyword: text("focus_keyword"),
    secondaryKeywords: text("secondary_keywords").array().notNull().default(emptyTextArray),
    canonicalUrl: text("canonical_url"),
    noindex: boolean("noindex").notNull().default(false),
    keyTakeaways: jsonb("key_takeaways").$type<KeyTakeaway[]>().notNull().default(emptyJsonArray),
    faq: jsonb("faq").$type<FaqEntry[]>().notNull().default(emptyJsonArray),
    sources: jsonb("sources").$type<SourceEntry[]>().notNull().default(emptyJsonArray),
    // Generated STORED: luôn đồng bộ, dùng cho GIN full-text search.
    searchDocument: tsvector("search_document").generatedAlwaysAs(
      sql`to_tsvector('simple', coalesce("title", '') || ' ' || coalesce("dek", '') || ' ' || coalesce("excerpt", '') || ' ' || coalesce("content_text", ''))`,
    ),
    // Bản chuẩn hoá không dấu do tầng ứng dụng điền khi lưu (GIN trigram).
    searchText: text("search_text").notNull().default(""),
    contentVersion: integer("content_version").notNull().default(1),
    ...timestamps,
  },
  (t) => [
    index("posts_status_published_at_idx").on(t.status, t.publishedAt.desc()),
    index("posts_primary_category_id_idx").on(t.primaryCategoryId),
    index("posts_author_id_idx").on(t.authorId),
    index("posts_search_document_idx").using("gin", t.searchDocument),
    // pg_trgm nằm trong schema `extensions` (xem 0000_baseline.sql) nên phải qualify opclass.
    index("posts_search_text_trgm_idx").using("gin", sql`${t.searchText} extensions.gin_trgm_ops`),
    index("posts_trend_eligible_idx")
      .on(t.status, t.publishedAt.desc())
      .where(
        sql`${t.isTrendEligible} = true AND ${t.status} = 'published' AND ${t.visibility} = 'public' AND ${t.noindex} = false`,
      ),
    index("posts_scheduled_for_idx")
      .on(t.scheduledFor)
      .where(sql`${t.status} = 'scheduled'`),
    check("posts_slug_format_check", slugCheck(t.slug)),
    check("posts_quality_multiplier_check", sql`${t.qualityMultiplier} BETWEEN 0.80 AND 1.20`),
    check("posts_reading_minutes_check", sql`${t.readingMinutes} >= 0`),
    check("posts_content_version_check", sql`${t.contentVersion} >= 1`),
    check(
      "posts_published_at_check",
      sql`${t.status} <> 'published' OR ${t.publishedAt} IS NOT NULL`,
    ),
  ],
);

export const postTags = pgTable(
  "post_tags",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.postId, t.tagId] }), index("post_tags_tag_id_idx").on(t.tagId)],
);

export const postRevisions = pgTable(
  "post_revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    editorId: uuid("editor_id").references(() => profiles.id, { onDelete: "set null" }),
    snapshotJson: jsonb("snapshot_json").$type<PostRevisionSnapshot>().notNull(),
    changeNote: text("change_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("post_revisions_post_id_created_at_idx").on(t.postId, t.createdAt.desc())],
);

/* -------------------------------------------------------------------------- */
/* seo_redirects / site_settings / audit_logs                                 */
/* -------------------------------------------------------------------------- */

export const seoRedirects = pgTable(
  "seo_redirects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fromPath: text("from_path").notNull().unique(),
    toPath: text("to_path").notNull(),
    statusCode: redirectStatusEnum("status_code").notNull().default("301"),
    createdBy: uuid("created_by").references(() => profiles.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("seo_redirects_paths_check", sql`${t.fromPath} LIKE '/%' AND ${t.toPath} LIKE '/%'`),
    check("seo_redirects_distinct_paths_check", sql`${t.fromPath} <> ${t.toPath}`),
  ],
);

export const siteSettings = pgTable(
  "site_settings",
  {
    id: integer("id").primaryKey().default(1),
    siteTitle: text("site_title").notNull().default("Matcha @ News"),
    defaultSeoDescription: text("default_seo_description").notNull().default(""),
    socialLinks: jsonb("social_links").$type<SocialLinks>().notNull().default(emptyJsonObject),
    organizationLogoUrl: text("organization_logo_url"),
    trendingWeights: jsonb("trending_weights")
      .$type<TrendingWeights>()
      .notNull()
      .default(emptyJsonObject),
    contributionsMode: contributionsModeEnum("contributions_mode").notNull().default("apply"),
    announcement: jsonb("announcement").$type<SiteSettingsAnnouncement | null>(),
    contactEmail: text("contact_email").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("site_settings_singleton_check", sql`${t.id} = 1`)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => profiles.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default(emptyJsonObject),
    ipHash: text("ip_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_entity_idx").on(t.entityType, t.entityId),
    index("audit_logs_actor_created_at_idx").on(t.actorId, t.createdAt.desc()),
    index("audit_logs_created_at_idx").on(t.createdAt.desc()),
  ],
);

/* -------------------------------------------------------------------------- */
/* contributor_applications — đơn xin cộng tác (P3-08)                        */
/* -------------------------------------------------------------------------- */

export const contributorApplications = pgTable(
  "contributor_applications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    message: text("message").notNull(),
    sampleUrls: text("sample_urls").array().notNull().default(emptyTextArray),
    status: applicationStatusEnum("status").notNull().default("pending"),
    reviewedBy: uuid("reviewed_by").references(() => profiles.id, { onDelete: "set null" }),
    reviewNote: text("review_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("contributor_applications_one_pending_per_user_idx")
      .on(t.userId)
      .where(sql`${t.status} = 'pending'`),
    index("contributor_applications_status_created_at_idx").on(t.status, t.createdAt.desc()),
    index("contributor_applications_user_created_at_idx").on(t.userId, t.createdAt.desc()),
    check(
      "contributor_applications_message_not_blank_check",
      sql`length(btrim(${t.message})) > 0`,
    ),
    check(
      "contributor_applications_review_state_check",
      sql`(${t.status} = 'pending' AND ${t.reviewedAt} IS NULL) OR (${t.status} <> 'pending' AND ${t.reviewedAt} IS NOT NULL)`,
    ),
  ],
);
