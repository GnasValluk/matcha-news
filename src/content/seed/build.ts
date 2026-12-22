/**
 * Dựng dữ liệu seed thuần từ nội dung mẫu (P2-02): không đọc DB, không đọc
 * filesystem — seed truyền hàm lấy dung lượng file thật, test truyền hàm giả.
 *
 * Mọi bài mẫu đều được gắn dấu "Bài mẫu" ở tiêu đề/dek/excerpt/SEO và một
 * callout cảnh báo ngay đầu thân bài; `noindex = true`, `is_trend_eligible =
 * false`, nguồn/FAQ rỗng để không giả làm bài báo đã kiểm chứng.
 */
import type { KeyTakeaway, PostRevisionSnapshot } from "../../db/schema.ts";
import { compileTiptapContent } from "../../lib/editor/compile.ts";
import type { TocEntry, TiptapDoc } from "../../lib/editor/types.ts";
import {
  ILLUSTRATION_COVERS,
  ILLUSTRATION_SECTION_KITS,
  type IllustrationCover,
  type IllustrationSectionSlug,
} from "../../lib/illustrations.ts";
import {
  SAMPLE_AUTHORS,
  SAMPLE_EDITOR_KEY,
  type SampleAuthorKey,
  type SampleAuthorRole,
} from "./authors.ts";
import {
  SAMPLE_CREDIT,
  SAMPLE_DEK_PREFIX,
  SAMPLE_DISCLAIMER,
  SAMPLE_EXCERPT_PREFIX,
  SAMPLE_NOTICE_TITLE,
  SAMPLE_REVISION_NOTE,
  SAMPLE_SEO_PREFIX,
  SAMPLE_TITLE_MARK,
} from "./constants.ts";
import { SAMPLE_POSTS, type SampleArticleType, type SamplePostSeed } from "./posts.ts";
import {
  SAMPLE_CATEGORIES,
  SAMPLE_TAGS,
  type SampleAccentToken,
  type SampleTagSlug,
} from "./taxonomy.ts";
import { callout, paragraph } from "./tiptap.ts";

export interface BuildSampleSeedOptions {
  /** Dung lượng thật (byte) của file tại URL public, ví dụ `/illustrations/...`. */
  sizeBytes: (publicUrl: string) => number;
}

export interface SampleAuthorRow {
  key: SampleAuthorKey;
  id: string;
  email: string;
  username: string;
  slug: string;
  displayName: string;
  role: SampleAuthorRole;
  bio: string;
  expertise: string[];
  rawUserMeta: Record<string, string>;
}

export interface SampleMediaRow {
  key: string;
  storagePath: string;
  url: string;
  width: number;
  height: number;
  mimeType: string;
  sizeBytes: number;
  altText: string;
  caption: string;
  credit: string;
  uploaderKey: SampleAuthorKey;
}

export interface SampleCategoryRow {
  slug: IllustrationSectionSlug;
  name: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  accentToken: SampleAccentToken;
  sortOrder: number;
  coverKey: string;
}

export interface SampleTagRow {
  slug: SampleTagSlug;
  name: string;
  description: string;
}

export interface SamplePostRow {
  slug: string;
  title: string;
  dek: string;
  excerpt: string;
  contentJson: TiptapDoc;
  contentHtml: string;
  contentText: string;
  toc: TocEntry[];
  readingMinutes: number;
  articleType: SampleArticleType;
  status: "published";
  visibility: "public";
  authorKey: SampleAuthorKey;
  editorKey: SampleAuthorKey;
  categorySlug: IllustrationSectionSlug;
  coverKey: string;
  ogKey: string;
  publishedAt: Date;
  contentUpdatedAt: Date;
  isFeatured: boolean;
  featuredRank: number | null;
  editorialRank: number | null;
  isEvergreen: boolean;
  isTrendEligible: false;
  qualityMultiplier: "1.00";
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  secondaryKeywords: string[];
  noindex: true;
  keyTakeaways: KeyTakeaway[];
  searchText: string;
  contentVersion: 1;
  tagSlugs: SampleTagSlug[];
  revisionNote: string;
  revisionSnapshot: PostRevisionSnapshot;
}

export interface BuiltSampleSeed {
  authors: SampleAuthorRow[];
  media: SampleMediaRow[];
  categories: SampleCategoryRow[];
  tags: SampleTagRow[];
  posts: SamplePostRow[];
}

const COVER_CHANNEL = "cover:";
const OG_CHANNEL = "og:";

function sectionCover(section: IllustrationSectionSlug): IllustrationCover {
  const kit = ILLUSTRATION_SECTION_KITS.find((item) => item.slug === section);
  const cover = kit
    ? ILLUSTRATION_COVERS.find((item) => item.id === kit.suggestedCover)
    : undefined;
  if (!kit || !cover) throw new Error(`Missing illustration kit for section "${section}"`);
  return cover;
}

function buildAuthors(): SampleAuthorRow[] {
  return SAMPLE_AUTHORS.map((author) => ({
    key: author.key,
    id: author.id,
    email: author.email,
    username: author.username,
    slug: author.slug,
    displayName: author.displayName,
    role: author.role,
    bio: author.bio,
    expertise: [...author.expertise],
    rawUserMeta: { full_name: author.displayName, sample_seed: "true" },
  }));
}

function buildMedia(options: BuildSampleSeedOptions): SampleMediaRow[] {
  const rows: SampleMediaRow[] = [];
  const push = (
    key: string,
    url: string,
    width: number,
    height: number,
    mimeType: string,
    altText: string,
    caption: string,
  ): void => {
    const bytes = options.sizeBytes(url);
    if (!Number.isInteger(bytes) || bytes <= 0) {
      throw new Error(`Asset ${url} has invalid byte size: ${bytes}`);
    }
    rows.push({
      key,
      storagePath: url.replace(/^\/+/, ""),
      url,
      width,
      height,
      mimeType,
      sizeBytes: bytes,
      altText,
      caption,
      credit: SAMPLE_CREDIT,
      uploaderKey: SAMPLE_EDITOR_KEY,
    });
  };

  for (const cover of ILLUSTRATION_COVERS) {
    push(
      `${COVER_CHANNEL}${cover.id}`,
      cover.src,
      cover.width,
      cover.height,
      "image/svg+xml",
      cover.alt,
      cover.name,
    );
    push(
      `${OG_CHANNEL}${cover.id}`,
      cover.ogSrc,
      cover.ogWidth,
      cover.ogHeight,
      "image/png",
      cover.alt,
      `${cover.name} — ảnh OG`,
    );
  }
  return rows;
}

function buildCategories(): SampleCategoryRow[] {
  return SAMPLE_CATEGORIES.map((category) => ({
    slug: category.slug,
    name: category.name,
    description: category.description,
    seoTitle: category.seoTitle,
    seoDescription: category.seoDescription,
    accentToken: category.accentToken,
    sortOrder: category.sortOrder,
    coverKey: `${COVER_CHANNEL}${sectionCover(category.slug).id}`,
  }));
}

function buildTags(): SampleTagRow[] {
  return SAMPLE_TAGS.map((tag) => ({
    slug: tag.slug,
    name: tag.name,
    description: tag.description,
  }));
}

function withNotice(content: TiptapDoc): TiptapDoc {
  const notice = callout("warning", SAMPLE_NOTICE_TITLE, paragraph(SAMPLE_DISCLAIMER));
  return { type: "doc", content: [notice, ...(content.content ?? [])] };
}

function buildPost(post: SamplePostSeed): SamplePostRow {
  const cover = sectionCover(post.section);
  const taggedContent = withNotice(post.content);
  const compiled = compileTiptapContent(taggedContent);

  const title = `${SAMPLE_TITLE_MARK} ${post.title}`;
  const dek = `${SAMPLE_DEK_PREFIX}${post.dek}`;
  const excerpt = `${SAMPLE_EXCERPT_PREFIX}${compiled.autoExcerpt}`;
  const seoTitle = `${SAMPLE_SEO_PREFIX}${post.seoTitle}`;
  const seoDescription = `${SAMPLE_SEO_PREFIX}${post.seoDescription}`;
  const keyTakeaways: KeyTakeaway[] = (post.keyTakeaways ?? []).map((text) => ({ text }));
  const secondaryKeywords = [...post.secondaryKeywords];
  const publishedAt = new Date(post.publishedAt);
  if (Number.isNaN(publishedAt.getTime())) {
    throw new Error(`Post "${post.slug}" has an invalid publishedAt date`);
  }
  const contentUpdatedAt = new Date(post.updatedAt ?? post.publishedAt);
  if (Number.isNaN(contentUpdatedAt.getTime())) {
    throw new Error(`Post "${post.slug}" has an invalid updatedAt date`);
  }

  const revisionSnapshot: PostRevisionSnapshot = {
    slug: post.slug,
    title,
    dek,
    excerpt,
    content_json: compiled.doc,
    content_html: compiled.html,
    content_text: compiled.contentText,
    toc: compiled.toc,
    seo_title: seoTitle,
    seo_description: seoDescription,
    focus_keyword: post.focusKeyword,
    secondary_keywords: secondaryKeywords,
    canonical_url: null,
    noindex: true,
    cover_media_id: null,
    og_media_id: null,
    key_takeaways: keyTakeaways,
    faq: [],
    sources: [],
  };

  return {
    slug: post.slug,
    title,
    dek,
    excerpt,
    contentJson: compiled.doc,
    contentHtml: compiled.html,
    contentText: compiled.contentText,
    toc: compiled.toc,
    readingMinutes: compiled.readingMinutes,
    articleType: post.articleType,
    status: "published",
    visibility: "public",
    authorKey: post.author,
    editorKey: SAMPLE_EDITOR_KEY,
    categorySlug: post.section,
    coverKey: `${COVER_CHANNEL}${cover.id}`,
    ogKey: `${OG_CHANNEL}${cover.id}`,
    publishedAt,
    contentUpdatedAt,
    isFeatured: post.featuredRank !== undefined,
    featuredRank: post.featuredRank ?? null,
    editorialRank: post.editorialRank ?? null,
    isEvergreen: post.articleType === "evergreen",
    isTrendEligible: false,
    qualityMultiplier: "1.00",
    seoTitle,
    seoDescription,
    focusKeyword: post.focusKeyword,
    secondaryKeywords,
    noindex: true,
    keyTakeaways,
    searchText: compiled.searchText,
    contentVersion: 1,
    tagSlugs: [...post.tags],
    revisionNote: SAMPLE_REVISION_NOTE,
    revisionSnapshot,
  };
}

/** Dựng toàn bộ payload seed; ném lỗi nếu nội dung mẫu thiếu category/tag/tác giả. */
export function buildSampleSeed(options: BuildSampleSeedOptions): BuiltSampleSeed {
  const authors = buildAuthors();
  const authorKeys = new Set(authors.map((author) => author.key));
  const categories = buildCategories();
  const categorySlugs = new Set(categories.map((category) => category.slug));
  const tags = buildTags();
  const tagSlugs = new Set(tags.map((tag) => tag.slug));
  const seenPostSlugs = new Set<string>();

  const posts = SAMPLE_POSTS.map((post) => {
    if (seenPostSlugs.has(post.slug)) {
      throw new Error(`Duplicate sample post slug "${post.slug}"`);
    }
    seenPostSlugs.add(post.slug);
    if (!authorKeys.has(post.author)) {
      throw new Error(`Post "${post.slug}" references unknown author "${post.author}"`);
    }
    if (!categorySlugs.has(post.section)) {
      throw new Error(`Post "${post.slug}" references unknown category "${post.section}"`);
    }
    const unknownTag = post.tags.find((tag) => !tagSlugs.has(tag));
    if (unknownTag) {
      throw new Error(`Post "${post.slug}" references unknown tag "${unknownTag}"`);
    }
    return buildPost(post);
  });

  return {
    authors,
    media: buildMedia(options),
    categories,
    tags,
    posts,
  };
}
