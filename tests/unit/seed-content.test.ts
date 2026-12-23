import { statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  SAMPLE_DEK_PREFIX,
  SAMPLE_DISCLAIMER,
  SAMPLE_EXCERPT_PREFIX,
  SAMPLE_NOTICE_TITLE,
  SAMPLE_REFERENCE_DATE,
  SAMPLE_SEO_PREFIX,
  SAMPLE_TITLE_MARK,
} from "@/content/seed/constants";
import { buildSampleSeed } from "@/content/seed/build";
import {
  evaluateAuthorIndexability,
  evaluateCategoryIndexability,
  evaluateTagIndexability,
} from "@/features/seo/indexability";
import { ILLUSTRATION_ASSETS } from "@/lib/illustrations";
import { SITE_SECTIONS } from "@/lib/site";

const publicDir = path.resolve(process.cwd(), "public");
const sizeBytes = (publicUrl: string): number =>
  statSync(path.join(publicDir, publicUrl.replace(/^\/+/, ""))).size;
const selfCreatedAssets = new Set<string>(Object.values(ILLUSTRATION_ASSETS));
const seed = buildSampleSeed({ sizeBytes });

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

describe("sample seed content (P2-02)", () => {
  it("covers 12–20 posts across all five pillars and at least three article types", () => {
    expect(seed.posts.length).toBeGreaterThanOrEqual(12);
    expect(seed.posts.length).toBeLessThanOrEqual(20);
    expect(seed.posts.length).toBe(15);

    const slugs = seed.posts.map((post) => post.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(SLUG_PATTERN);

    const sections = new Map<string, number>();
    for (const post of seed.posts) {
      sections.set(post.categorySlug, (sections.get(post.categorySlug) ?? 0) + 1);
    }
    expect(new Set(sections.keys())).toEqual(new Set(SITE_SECTIONS.map((section) => section.slug)));
    for (const section of SITE_SECTIONS) {
      expect(sections.get(section.slug) ?? 0, section.slug).toBeGreaterThanOrEqual(2);
    }

    const articleTypes = new Set(seed.posts.map((post) => post.articleType));
    expect(articleTypes.size).toBeGreaterThanOrEqual(3);

    for (const post of seed.posts) {
      expect(post.contentHtml.length, post.slug).toBeGreaterThan(200);
      expect(post.contentText.length, post.slug).toBeGreaterThan(200);
      expect(post.toc.length, post.slug).toBeGreaterThan(0);
      expect(post.readingMinutes, post.slug).toBeGreaterThanOrEqual(1);
      expect(post.searchText.length, post.slug).toBeGreaterThan(0);
      expect(post.focusKeyword.trim().length, post.slug).toBeGreaterThan(0);
      expect(post.secondaryKeywords.length, post.slug).toBeGreaterThan(0);
    }
  });

  it("marks every sample post clearly in metadata, body and revision snapshot", () => {
    for (const post of seed.posts) {
      expect(post.title.startsWith(SAMPLE_TITLE_MARK), post.slug).toBe(true);
      expect(post.dek.startsWith(SAMPLE_DEK_PREFIX), post.slug).toBe(true);
      expect(post.excerpt.startsWith(SAMPLE_EXCERPT_PREFIX), post.slug).toBe(true);
      expect(post.seoTitle.startsWith(SAMPLE_SEO_PREFIX), post.slug).toBe(true);
      expect(post.seoDescription.startsWith(SAMPLE_SEO_PREFIX), post.slug).toBe(true);

      const firstBlock = post.contentJson.content?.[0];
      expect(firstBlock?.type, post.slug).toBe("callout");
      expect(firstBlock?.attrs?.tone, post.slug).toBe("warning");
      expect(firstBlock?.attrs?.title, post.slug).toBe(SAMPLE_NOTICE_TITLE);
      expect(post.contentText, post.slug).toContain(SAMPLE_DISCLAIMER);
      expect(post.contentHtml, post.slug).toContain(SAMPLE_DISCLAIMER);

      expect(post.revisionSnapshot.title, post.slug).toBe(post.title);
      expect(post.revisionSnapshot.dek, post.slug).toBe(post.dek);
      expect(post.revisionSnapshot.excerpt, post.slug).toBe(post.excerpt);
      expect(post.revisionSnapshot.seo_title, post.slug).toBe(post.seoTitle);

      // Bài mẫu không bao giờ được index hay vào trending, kể cả khi deploy production.
      expect(post.noindex, post.slug).toBe(true);
      expect(post.revisionSnapshot.noindex, post.slug).toBe(true);
      expect(post.isTrendEligible, post.slug).toBe(false);
    }
  });

  it("never invents sources, FAQs or unverified claims", () => {
    for (const post of seed.posts) {
      expect(post.revisionSnapshot.sources, post.slug).toEqual([]);
      expect(post.revisionSnapshot.faq, post.slug).toEqual([]);
      expect(post.revisionSnapshot.canonical_url, post.slug).toBeNull();
      expect(post.contentText, post.slug).not.toContain("[CẦN KIỂM CHỨNG]");
      expect(post.contentText, post.slug).not.toMatch(/https?:\/\//);
      expect(post.contentHtml, post.slug).not.toContain("http://");
      expect(post.contentHtml, post.slug).not.toContain("https://");
    }
  });

  it("uses only self-created illustration assets with real dimensions, sizes and credits", () => {
    expect(seed.media.length).toBe(10);
    const mediaKeys = new Set(seed.media.map((item) => item.key));
    expect(mediaKeys.size).toBe(seed.media.length);

    for (const item of seed.media) {
      expect(selfCreatedAssets.has(item.url), item.url).toBe(true);
      expect(item.storagePath.startsWith("/"), item.storagePath).toBe(false);
      expect(item.width, item.url).toBeGreaterThan(0);
      expect(item.height, item.url).toBeGreaterThan(0);
      expect(item.sizeBytes, item.url).toBeGreaterThan(0);
      expect(item.sizeBytes, item.url).toBe(sizeBytes(item.url));
      expect(["image/svg+xml", "image/png"]).toContain(item.mimeType);
      expect(item.altText.trim().length, item.url).toBeGreaterThan(0);
      expect(item.credit, item.url).toContain("Matcha @ News");
      expect(item.credit, item.url).toContain("minh hoạ tự tạo");
    }

    for (const category of seed.categories) {
      expect(mediaKeys.has(category.coverKey), category.slug).toBe(true);
    }
    for (const post of seed.posts) {
      expect(post.coverKey, post.slug).toMatch(/^cover:/);
      expect(post.ogKey, post.slug).toMatch(/^og:/);
      expect(mediaKeys.has(post.coverKey), post.slug).toBe(true);
      expect(mediaKeys.has(post.ogKey), post.slug).toBe(true);

      const inlineImages = [...post.contentHtml.matchAll(/<img src="([^"]+)"/g)].map(
        (match) => match[1],
      );
      for (const src of inlineImages) {
        expect(selfCreatedAssets.has(src ?? ""), `${post.slug}: ${src}`).toBe(true);
      }
    }
  });

  it("satisfies taxonomy and author indexability rules from SEO docs", () => {
    const categoryCount = new Map<string, number>();
    const tagCount = new Map<string, number>();
    const authorCount = new Map<string, number>();
    for (const post of seed.posts) {
      categoryCount.set(post.categorySlug, (categoryCount.get(post.categorySlug) ?? 0) + 1);
      authorCount.set(post.authorKey, (authorCount.get(post.authorKey) ?? 0) + 1);
      for (const tagSlug of post.tagSlugs) {
        tagCount.set(tagSlug, (tagCount.get(tagSlug) ?? 0) + 1);
      }
    }

    for (const category of seed.categories) {
      expect(category.description.trim().length, category.slug).toBeGreaterThan(0);
      expect(category.seoTitle?.trim().length, category.slug).toBeGreaterThan(0);
      expect(category.seoDescription?.trim().length, category.slug).toBeGreaterThan(0);
      expect(category.slug, category.slug).toMatch(SLUG_PATTERN);
      const decision = evaluateCategoryIndexability({
        description: category.description,
        publishedPostCount: categoryCount.get(category.slug) ?? 0,
      });
      expect(decision.index, category.slug).toBe(true);
    }

    for (const tag of seed.tags) {
      expect(tag.description.trim().length, tag.slug).toBeGreaterThan(0);
      expect(tag.slug, tag.slug).toMatch(SLUG_PATTERN);
      const count = tagCount.get(tag.slug) ?? 0;
      const decision = evaluateTagIndexability({
        description: tag.description,
        publishedPostCount: count,
      });
      expect(decision.index, tag.slug).toBe(count >= 3);
    }
    // Hai tag cố ý mỏng để minh hoạ luật noindex, follow khi chưa đủ 3 bài.
    expect(tagCount.get("nhat-ky")).toBe(1);
    expect(tagCount.get("xu-huong")).toBe(2);

    for (const author of seed.authors) {
      expect(author.bio?.trim().length, author.key).toBeGreaterThan(0);
      expect(author.slug, author.key).toMatch(SLUG_PATTERN);
      expect(author.username.trim().length, author.key).toBeGreaterThan(0);
      const decision = evaluateAuthorIndexability({
        bio: author.bio,
        publishedPostCount: authorCount.get(author.key) ?? 0,
      });
      expect(decision.index, author.key).toBe(true);
    }
  });

  it("keeps dates valid and output deterministic for idempotent re-seeding", () => {
    const reference = new Date(SAMPLE_REFERENCE_DATE).getTime();
    const editorialRanks: number[] = [];
    const featuredRanks: number[] = [];

    for (const post of seed.posts) {
      expect(post.publishedAt.getTime(), post.slug).toBeLessThan(reference);
      expect(post.contentUpdatedAt.getTime(), post.slug).toBeGreaterThanOrEqual(
        post.publishedAt.getTime(),
      );
      expect(post.isEvergreen, post.slug).toBe(post.articleType === "evergreen");
      expect(post.status, post.slug).toBe("published");
      expect(post.visibility, post.slug).toBe("public");
      expect(post.editorKey, post.slug).toBe("bien-tap");
      if (post.editorialRank !== null) editorialRanks.push(post.editorialRank);
      if (post.featuredRank !== null) featuredRanks.push(post.featuredRank);
    }

    expect(new Set(editorialRanks).size).toBe(editorialRanks.length);
    expect(new Set(featuredRanks).size).toBe(featuredRanks.length);
    expect(buildSampleSeed({ sizeBytes })).toEqual(seed);
  });
});
