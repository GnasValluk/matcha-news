import { describe, expect, it } from "vitest";
import {
  AUTHOR_MIN_PUBLISHED_POSTS,
  CATEGORY_MIN_PUBLISHED_POSTS,
  ROBOTS_INDEX,
  ROBOTS_NOINDEX_FOLLOW,
  ROBOTS_NOINDEX_NOFOLLOW,
  TAG_MIN_PUBLISHED_POSTS,
  evaluateAuthorIndexability,
  evaluateCategoryIndexability,
  evaluateTagIndexability,
  privateAreaDecision,
  routeIndexability,
  utilityPageDecision,
} from "@/features/seo/indexability";

describe("Indexability category/tag/author (SEO §1.1, §1.3)", () => {
  it("category chỉ index khi có mô tả riêng và đủ 2 bài published", () => {
    expect(CATEGORY_MIN_PUBLISHED_POSTS).toBe(2);

    const ok = evaluateCategoryIndexability({
      description: "  Công nghệ và sản phẩm số.  ",
      publishedPostCount: 2,
    });
    expect(ok).toMatchObject({
      index: true,
      follow: true,
      sitemap: true,
      robots: ROBOTS_INDEX,
      reason: "indexable",
      reasons: [],
    });

    const noDescription = evaluateCategoryIndexability({
      description: "   ",
      publishedPostCount: 10,
    });
    expect(noDescription).toMatchObject({
      index: false,
      follow: true,
      sitemap: false,
      robots: ROBOTS_NOINDEX_FOLLOW,
      reason: "missing-description",
      reasons: ["missing-description"],
    });

    const tooFew = evaluateCategoryIndexability({ description: "Mô tả", publishedPostCount: 1 });
    expect(tooFew).toMatchObject({
      index: false,
      follow: true,
      sitemap: false,
      reason: "insufficient-posts",
      reasons: ["insufficient-posts"],
    });

    const both = evaluateCategoryIndexability({ description: null, publishedPostCount: -3 });
    expect(both.index).toBe(false);
    expect(both.reasons).toEqual(["missing-description", "insufficient-posts"]);
    expect(both.reason).toBe("missing-description");
  });

  it("tag đòi ≥ 3 bài published, chặt hơn category", () => {
    expect(TAG_MIN_PUBLISHED_POSTS).toBe(3);

    expect(evaluateTagIndexability({ description: "Matcha", publishedPostCount: 3 }).index).toBe(
      true,
    );
    const twoPosts = evaluateTagIndexability({ description: "Matcha", publishedPostCount: 2 });
    expect(twoPosts).toMatchObject({
      index: false,
      follow: true,
      sitemap: false,
      reason: "insufficient-posts",
    });
    expect(evaluateTagIndexability({ description: "", publishedPostCount: 5 }).reason).toBe(
      "missing-description",
    );
  });

  it("author cần bio và ít nhất 1 bài published", () => {
    expect(AUTHOR_MIN_PUBLISHED_POSTS).toBe(1);
    expect(
      evaluateAuthorIndexability({ bio: "Phóng viên công nghệ", publishedPostCount: 1 }),
    ).toMatchObject({
      index: true,
      sitemap: true,
      robots: ROBOTS_INDEX,
    });
    expect(evaluateAuthorIndexability({ bio: " ", publishedPostCount: 4 })).toMatchObject({
      index: false,
      follow: true,
      robots: ROBOTS_NOINDEX_FOLLOW,
      reason: "missing-bio",
    });
    expect(evaluateAuthorIndexability({ bio: "Bio", publishedPostCount: 0 })).toMatchObject({
      index: false,
      reason: "insufficient-posts",
    });
  });

  it("đếm bài không hợp lệ được coi là 0 và mô tả toàn khoảng trắng là thiếu", () => {
    for (const invalid of [Number.NaN, Number.POSITIVE_INFINITY, -1, 0.9]) {
      expect(
        evaluateCategoryIndexability({ description: "Có mô tả", publishedPostCount: invalid })
          .index,
        String(invalid),
      ).toBe(false);
    }
    expect(
      evaluateCategoryIndexability({ description: "\n\t", publishedPostCount: 5 }).reason,
    ).toBe("missing-description");
  });
});

describe("Route đặc biệt — robots và sitemap (SEO §1.3)", () => {
  it("utility page: noindex, follow; khu vực riêng: noindex, nofollow", () => {
    expect(utilityPageDecision()).toMatchObject({
      index: false,
      follow: true,
      sitemap: false,
      robots: ROBOTS_NOINDEX_FOLLOW,
      reason: "utility-page",
    });
    expect(privateAreaDecision()).toMatchObject({
      index: false,
      follow: false,
      sitemap: false,
      robots: ROBOTS_NOINDEX_NOFOLLOW,
      reason: "private-or-preview",
    });
  });

  it("nhận diện /studio, đăng nhập, đăng ký, preview, API là khu vực noindex nofollow", () => {
    for (const path of [
      "/studio",
      "/studio/posts/123",
      "/dang-nhap",
      "/dang-ky?next=/studio",
      "/preview/abc",
      "/api",
      "/api/posts?page=2",
    ]) {
      expect(routeIndexability(path), path).toMatchObject({
        index: false,
        follow: false,
        robots: ROBOTS_NOINDEX_NOFOLLOW,
      });
    }
  });

  it("nhận diện /tim-kiem và /lab là utility page, giữ follow", () => {
    for (const path of ["/tim-kiem", "/tim-kiem?q=matcha", "/lab", "/lab/"]) {
      expect(routeIndexability(path), path).toMatchObject({
        index: false,
        follow: true,
        robots: ROBOTS_NOINDEX_FOLLOW,
        reason: "utility-page",
      });
    }
  });

  it("cờ preview thắng route thường; route nội dung trả null để nơi gọi tự quyết", () => {
    expect(routeIndexability("/bai-viet/abc", { isPreview: true })).toMatchObject({
      index: false,
      follow: false,
      reason: "private-or-preview",
    });
    for (const path of ["/", "/bai-viet/abc", "/chu-de/cong-nghe", "/studioABC", "/lab-notes"]) {
      expect(routeIndexability(path), path).toBeNull();
    }
  });
});
