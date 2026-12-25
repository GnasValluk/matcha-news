import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { buildPaginationItems } from "@/components/editorial/pagination";
import {
  ROBOTS_INDEX,
  ROBOTS_NOINDEX_FOLLOW,
  ROBOTS_NOINDEX_NOFOLLOW,
} from "@/features/seo/indexability";
import {
  buildAuthorProfileJsonLd,
  buildCollectionPageJsonLd,
  buildTaxonomyJsonLd,
  type TaxonomyJsonLdGraph,
} from "@/features/seo/taxonomy-jsonld";
import {
  buildAuthorPageData,
  buildCategoryPageData,
  buildTagPageData,
  buildTaxonomyBreadcrumbs,
  getTaxonomyRobots,
} from "@/features/taxonomy/model";
import { buildTaxonomyMetadata, buildTaxonomyNotFoundMetadata } from "@/features/taxonomy/metadata";
import { taxonomyPagedPath } from "@/features/taxonomy/rewrite";
import { TaxonomyPageView } from "@/features/taxonomy/taxonomy-page";
import type {
  TaxonomyAuthorBase,
  TaxonomyCategoryBase,
  TaxonomyPostRecord,
  TaxonomyProfileRecord,
  TaxonomyTagBase,
} from "@/features/taxonomy/types";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");
const render = (element: ReactElement): string => renderToStaticMarkup(element);

const NOW = "2026-12-24T05:00:00.000Z";
const SITE = "https://matchanews.example";
const CONTAINER_START = "2026-12-21T03:00:00.000Z";

function isoHoursBefore(hours: number): string {
  return new Date(Date.parse(CONTAINER_START) - hours * 3_600_000).toISOString();
}

function postRow(
  overrides: Partial<TaxonomyPostRecord> & Pick<TaxonomyPostRecord, "id" | "slug">,
): TaxonomyPostRecord {
  const slug = overrides.slug;
  return {
    title: `Bài ${slug}`,
    dek: `Tóm tắt ${slug}`,
    excerpt: `Trích ${slug}`,
    status: "published",
    visibility: "public",
    publishedAt: "2026-12-20T03:00:00.000Z",
    readingMinutes: 5,
    categorySlug: "cong-nghe",
    categoryName: "Công nghệ",
    authorName: "Biên tập viên mẫu",
    coverUrl: "/illustrations/covers/cover-matcha-cup.svg",
    coverAlt: `Ảnh ${slug}`,
    coverCredit: "Minh hoạ: Matcha @ News",
    ...overrides,
  };
}

const POSTS: TaxonomyPostRecord[] = Array.from({ length: 12 }, (_, index) =>
  postRow({
    id: `p${String(index + 1).padStart(2, "0")}`,
    slug: `bai-so-${String(index + 1).padStart(2, "0")}`,
    title: `Bài số ${String(index + 1).padStart(2, "0")}`,
    publishedAt: isoHoursBefore(index),
    readingMinutes: 4 + (index % 3),
  }),
);

const INVISIBLE_POSTS: TaxonomyPostRecord[] = [
  postRow({ id: "draft", slug: "ban-nhap", status: "draft" }),
  postRow({ id: "private", slug: "rieng-tu", visibility: "private" }),
  postRow({ id: "future", slug: "hen-gio", publishedAt: "2026-12-30T00:00:00.000Z" }),
  postRow({ id: "bad-date", slug: "ngay-sai", publishedAt: "không-phải-ngày" }),
  postRow({ id: "p01", slug: "trung-id", title: "Bài trùng id" }),
];

const CATEGORY = {
  id: "c1",
  slug: "cong-nghe",
  name: "Công nghệ",
  description: "Công nghệ đặt trong đời sống con người, không phải thông cáo báo chí.",
  seoTitle: "Công nghệ — Chuyên mục",
  seoDescription: "Mô tả SEO riêng cho chuyên mục Công nghệ.",
} as const;

const CATEGORY_BASE: TaxonomyCategoryBase = {
  category: CATEGORY,
  posts: [...POSTS, ...INVISIBLE_POSTS],
};

const TAG = {
  id: "t1",
  slug: "matcha",
  name: "Matcha",
  description: "Mọi câu chuyện quanh chén trà xanh.",
} as const;

const TAG_BASE: TaxonomyTagBase = { tag: TAG, posts: POSTS };

const PROFILE: TaxonomyProfileRecord = {
  id: "u1",
  slug: "bien-tap-vien-mau",
  displayName: "Biên tập viên mẫu",
  bio: "Phụ trách mảng công nghệ của tòa soạn, viết chậm và kiểm chứng kỹ.",
  expertise: ["Công nghệ", "Trí tuệ nhân tạo", "Công nghệ", "  "],
  socialLinks: {
    facebook: "https://facebook.com/mau",
    x: "javascript:alert(1)",
    linkedin: "https://linkedin.com/in/mau",
    website: "/no",
    threads: "   ",
  },
  role: "editor",
  avatar: {
    url: "/mascot/matchi-face-512.png",
    altText: "Ảnh đại diện mẫu",
    width: 512,
    height: 512,
  },
};

const AUTHOR_BASE: TaxonomyAuthorBase = { profile: PROFILE, posts: POSTS };

const CAT_PAGE_1 = buildCategoryPageData(CATEGORY_BASE, { page: undefined, now: NOW });
const CAT_PAGE_2 = buildCategoryPageData(CATEGORY_BASE, { page: "2", now: NOW });
const CAT_PAGE_OVER = buildCategoryPageData(CATEGORY_BASE, { page: "999", now: NOW });
const TAG_PAGE = buildTagPageData(TAG_BASE, { now: NOW });
const THIN_TAG = buildTagPageData(
  { tag: { ...TAG, slug: "nhat-ky", name: "Nhật ký" }, posts: POSTS.slice(0, 2) },
  { now: NOW },
);
const NO_DESC_TAG = buildTagPageData(
  { tag: { ...TAG, slug: "khong-mo-ta", description: "" }, posts: POSTS.slice(0, 6) },
  { now: NOW },
);
const AUTHOR_PAGE = buildAuthorPageData(AUTHOR_BASE, { now: NOW });
const AUTHOR_NO_BIO = buildAuthorPageData(
  { profile: { ...PROFILE, bio: "" }, posts: POSTS.slice(0, 3) },
  { now: NOW },
);
const AUTHOR_NO_POSTS = buildAuthorPageData({ profile: PROFILE, posts: [] }, { now: NOW });

function jsonLdFrom(markup: string): TaxonomyJsonLdGraph {
  const match = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(markup);
  expect(match?.[1], "JSON-LD script").toBeTruthy();
  return JSON.parse(match?.[1] ?? "{}") as TaxonomyJsonLdGraph;
}

function nodeByType(graph: TaxonomyJsonLdGraph, type: string): Record<string, unknown> | undefined {
  return graph["@graph"].find((node) => {
    const value = node["@type"];
    return value === type || (Array.isArray(value) && value.includes(type));
  });
}

function noEmptyFields(value: unknown, at = "root"): void {
  if (typeof value === "string") {
    expect(value.trim(), at).not.toBe("");
    return;
  }
  if (Array.isArray(value)) {
    expect(value.length, at).toBeGreaterThan(0);
    value.forEach((item, index) => noEmptyFields(item, `${at}[${index}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) noEmptyFields(child, `${at}.${key}`);
  }
}

describe("Taxonomy model — chuyên mục, tag, tác giả (P2-06)", () => {
  it("lọc published/public/đã đến giờ, bỏ trùng id và sắp xếp mới nhất trước", () => {
    expect(CAT_PAGE_1.posts.map((post) => post.id)).toEqual(
      Array.from({ length: 10 }, (_, index) => `p${String(index + 1).padStart(2, "0")}`),
    );
    expect(CAT_PAGE_1.publishedPostCount).toBe(12);
    expect(CAT_PAGE_1.pagination).toMatchObject({
      page: 1,
      pageSize: 10,
      totalItems: 12,
      totalPages: 2,
      hasPrevious: false,
      hasNext: true,
      firstItem: 1,
      lastItem: 10,
    });
    const first = CAT_PAGE_1.posts[0];
    expect(first).toMatchObject({
      id: "p01",
      slug: "bai-so-01",
      href: "/bai-viet/bai-so-01",
      title: "Bài số 01",
      excerpt: "Tóm tắt bai-so-01",
      category: { name: "Công nghệ", href: "/chu-de/cong-nghe" },
      author: "Biên tập viên mẫu",
      publishedAt: isoHoursBefore(0),
      readingMinutes: 4,
      image: {
        src: "/illustrations/covers/cover-matcha-cup.svg",
        alt: "Ảnh bai-so-01",
        credit: "Minh hoạ: Matcha @ News",
      },
    });
    const ids = CAT_PAGE_1.posts.map((post) => post.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const hidden of ["draft", "private", "future", "bad-date"]) {
      expect(ids).not.toContain(hidden);
    }
  });

  it("phân trang: trang 1 canonical sạch, ?page=2 self-canonical, vượt trang cuối kẹp về trang cuối", () => {
    expect(CAT_PAGE_1.basePath).toBe("/chu-de/cong-nghe");
    expect(CAT_PAGE_1.canonicalPath).toBe("/chu-de/cong-nghe");

    expect(CAT_PAGE_2.posts.map((post) => post.id)).toEqual(["p11", "p12"]);
    expect(CAT_PAGE_2.pagination).toMatchObject({
      page: 2,
      totalPages: 2,
      hasPrevious: true,
      hasNext: false,
      firstItem: 11,
      lastItem: 12,
    });
    expect(CAT_PAGE_2.canonicalPath).toBe("/chu-de/cong-nghe?page=2");
    expect(CAT_PAGE_2.publishedPostCount).toBe(12);

    expect(CAT_PAGE_OVER.pagination.page).toBe(2);
    expect(CAT_PAGE_OVER.canonicalPath).toBe("/chu-de/cong-nghe?page=2");
    expect(CAT_PAGE_OVER.posts.map((post) => post.id)).toEqual(["p11", "p12"]);

    for (const invalid of ["abc", "0", "-2", "1.5", "", null]) {
      const page = buildCategoryPageData(CATEGORY_BASE, { page: invalid, now: NOW });
      expect(page.pagination.page, String(invalid)).toBe(1);
      expect(page.canonicalPath, String(invalid)).toBe("/chu-de/cong-nghe");
    }

    const tagPage2 = buildTagPageData(TAG_BASE, { page: 2, now: NOW });
    expect(tagPage2.canonicalPath).toBe("/tag/matcha?page=2");
    expect(tagPage2.basePath).toBe("/tag/matcha");
  });

  it("danh sách trang rút gọn có ellipsis khi nhiều trang", () => {
    expect(buildPaginationItems(1, 5)).toEqual([1, 2, 3, 4, 5]);
    const items = buildPaginationItems(5, 12);
    expect(items).toEqual([1, "ellipsis", 4, 5, 6, "ellipsis", 12]);
    expect(buildPaginationItems(1, 12)).toEqual([1, 2, "ellipsis", 12]);
  });

  it("thông tin thiếu/không hợp lệ được chuẩn hoá an toàn (không bịa dữ liệu)", () => {
    const bare = buildCategoryPageData(
      {
        category: {
          id: "c-bare",
          slug: "trong",
          name: "  ",
          description: "   ",
          seoTitle: null,
          seoDescription: null,
        },
        posts: [
          postRow({
            id: "x1",
            slug: "bai-khong-anh",
            coverUrl: "javascript:alert(1)",
            categorySlug: "Slug Không Hợp Lệ",
            categoryName: "",
            authorName: "",
            readingMinutes: Number.NaN,
            dek: "",
            excerpt: "Trích dự phòng",
          }),
        ],
      },
      { now: NOW },
    );
    expect(bare.category.name).toBe("Chuyên mục");
    expect(bare.heading).toBe("Chuyên mục");
    expect(bare.seoTitle).toBe("Chuyên mục — Chuyên mục");
    expect(bare.indexability.index).toBe(false);
    expect(bare.posts[0]).toMatchObject({
      title: "Bài bai-khong-anh",
      excerpt: "Trích dự phòng",
      category: { name: "Chuyên mục" },
      readingMinutes: 0,
    });
    expect(bare.posts[0]?.image).toBeUndefined();
    expect(bare.posts[0]?.author).toBeUndefined();
    expect(bare.posts[0]?.category.href).toBeUndefined();
  });

  it("luật index: category mô tả + ≥2 bài; tag mô tả + ≥3 bài; author bio + ≥1 bài", () => {
    expect(CAT_PAGE_1.indexability).toMatchObject({ index: true, follow: true, sitemap: true });
    expect(CAT_PAGE_1.indexability.robots).toBe(ROBOTS_INDEX);

    const catNoDesc = buildCategoryPageData(
      { ...CATEGORY_BASE, category: { ...CATEGORY, description: "" } },
      { now: NOW },
    );
    expect(catNoDesc.indexability.index).toBe(false);
    expect(catNoDesc.indexability.robots).toBe(ROBOTS_NOINDEX_FOLLOW);
    const catOnePost = buildCategoryPageData(
      { ...CATEGORY_BASE, posts: POSTS.slice(0, 1) },
      { now: NOW },
    );
    expect(catOnePost.indexability.index).toBe(false);

    expect(TAG_PAGE.indexability.index).toBe(true);
    expect(THIN_TAG.publishedPostCount).toBe(2);
    expect(THIN_TAG.indexability).toMatchObject({
      index: false,
      follow: true,
      sitemap: false,
      robots: ROBOTS_NOINDEX_FOLLOW,
      reason: "insufficient-posts",
    });
    expect(NO_DESC_TAG.indexability.index).toBe(false);
    expect(NO_DESC_TAG.indexability.reason).toBe("missing-description");

    expect(AUTHOR_PAGE.indexability.index).toBe(true);
    expect(AUTHOR_NO_BIO.indexability).toMatchObject({
      index: false,
      follow: true,
      reason: "missing-bio",
      robots: ROBOTS_NOINDEX_FOLLOW,
    });
    expect(AUTHOR_NO_POSTS.indexability).toMatchObject({
      index: false,
      follow: true,
      reason: "insufficient-posts",
    });
  });

  it("robots: non-production luôn noindex,nofollow; production theo quyết định indexability", () => {
    expect(getTaxonomyRobots(CAT_PAGE_1.indexability, false)).toEqual({
      index: false,
      follow: false,
      robots: ROBOTS_NOINDEX_NOFOLLOW,
    });
    expect(getTaxonomyRobots(THIN_TAG.indexability, false).robots).toBe(ROBOTS_NOINDEX_NOFOLLOW);
    expect(getTaxonomyRobots(CAT_PAGE_1.indexability, true)).toEqual({
      index: true,
      follow: true,
      robots: ROBOTS_INDEX,
    });
    expect(getTaxonomyRobots(THIN_TAG.indexability, true)).toEqual({
      index: false,
      follow: true,
      robots: ROBOTS_NOINDEX_FOLLOW,
    });
  });

  it("tác giả: bio, avatar, lĩnh vực và chỉ link xã hội http(s) thật", () => {
    expect(AUTHOR_PAGE.author).toEqual({
      id: "u1",
      slug: "bien-tap-vien-mau",
      name: "Biên tập viên mẫu",
      href: "/tac-gia/bien-tap-vien-mau",
      bio: PROFILE.bio,
      expertise: ["Công nghệ", "Trí tuệ nhân tạo"],
      socialLinks: [
        { label: "Facebook", href: "https://facebook.com/mau" },
        { label: "LinkedIn", href: "https://linkedin.com/in/mau" },
      ],
      avatar: {
        src: "/mascot/matchi-face-512.png",
        alt: "Ảnh đại diện mẫu",
        width: 512,
        height: 512,
      },
    });
    expect(AUTHOR_PAGE.basePath).toBe("/tac-gia/bien-tap-vien-mau");
    expect(AUTHOR_PAGE.heading).toBe("Biên tập viên mẫu");
    expect(AUTHOR_PAGE.pagination.totalPages).toBe(2);

    const noAvatar = buildAuthorPageData(
      { profile: { ...PROFILE, avatar: null }, posts: [] },
      { now: NOW },
    );
    expect(noAvatar.author.avatar).toBeUndefined();
    expect(noAvatar.posts).toEqual([]);
    expect(noAvatar.description).toBe(PROFILE.bio);
  });

  it("breadcrumb 2 cấp Trang chủ › tên trang, mục hiện tại không có href", () => {
    expect(buildTaxonomyBreadcrumbs("Công nghệ")).toEqual([
      { label: "Trang chủ", href: "/" },
      { label: "Công nghệ" },
    ]);
    expect(CAT_PAGE_1.breadcrumbs).toEqual(buildTaxonomyBreadcrumbs("Công nghệ"));
    expect(TAG_PAGE.breadcrumbs[1]).toEqual({ label: "Matcha" });
    expect(AUTHOR_PAGE.breadcrumbs[1]).toEqual({ label: "Biên tập viên mẫu" });
  });
});

describe("Taxonomy metadata — canonical, OG, robots (P2-06)", () => {
  it("trang 1 canonical sạch, tiêu đề/mô tả riêng, OG ảnh thương hiệu 1200×630", () => {
    const meta = buildTaxonomyMetadata({
      data: CAT_PAGE_1,
      siteUrl: `${SITE}///`,
      siteIndexable: true,
    });
    expect(meta.title).toBe("Công nghệ — Chuyên mục");
    expect(meta.description).toBe("Mô tả SEO riêng cho chuyên mục Công nghệ.");
    expect(meta.alternates?.canonical).toBe(`${SITE}/chu-de/cong-nghe`);
    expect(meta.robots).toBe(ROBOTS_INDEX);
    expect(JSON.stringify(meta)).not.toContain("?page=");

    const og = meta.openGraph as unknown as {
      url?: string;
      siteName?: string;
      images?: Array<{ url?: string; width?: number; height?: number; alt?: string }>;
    };
    expect(og.url).toBe(`${SITE}/chu-de/cong-nghe`);
    const ogImage = og.images?.[0];
    expect(ogImage?.url).toMatch(
      /^https:\/\/matchanews\.example\/api\/og\/chu-de\/cong-nghe\?v=[0-9a-f]{8}$/,
    );
    expect(ogImage).toMatchObject({
      width: 1200,
      height: 630,
      alt: "Công nghệ — Chuyên mục",
    });
    const twitter = meta.twitter as unknown as {
      card?: string;
      images?: Array<{ url?: string }>;
    };
    expect(twitter.card).toBe("summary_large_image");
    expect(twitter.images?.[0]?.url).toBe(ogImage?.url);
  });

  it("?page=2 self-canonical tuyệt đối kèm query; mô tả fallback dùng mô tả category/tag/bio", () => {
    const page2 = buildTaxonomyMetadata({
      data: CAT_PAGE_2,
      siteUrl: SITE,
      siteIndexable: true,
    });
    expect(page2.alternates?.canonical).toBe(`${SITE}/chu-de/cong-nghe?page=2`);
    const og = page2.openGraph as unknown as { url?: string };
    expect(og.url).toBe(`${SITE}/chu-de/cong-nghe?page=2`);

    const tagMeta = buildTaxonomyMetadata({ data: TAG_PAGE, siteUrl: SITE, siteIndexable: true });
    expect(tagMeta.title).toBe("Matcha — Thẻ chủ đề");
    expect(tagMeta.description).toBe(TAG.description);
    expect(tagMeta.robots).toBe(ROBOTS_INDEX);

    const authorMeta = buildTaxonomyMetadata({
      data: AUTHOR_PAGE,
      siteUrl: SITE,
      siteIndexable: true,
    });
    expect(authorMeta.title).toBe("Biên tập viên mẫu — Tác giả");
    expect(authorMeta.description).toBe(PROFILE.bio);
    expect(authorMeta.alternates?.canonical).toBe(`${SITE}/tac-gia/bien-tap-vien-mau`);

    const authorOg = authorMeta.openGraph as unknown as {
      images?: Array<{ url?: string; width?: number; height?: number }>;
    };
    expect(authorOg.images?.[0]?.url).toMatch(
      /^https:\/\/matchanews\.example\/api\/og\/tac-gia\/bien-tap-vien-mau\?v=[0-9a-f]{8}$/,
    );
    expect(authorOg.images?.[0]).toMatchObject({ width: 1200, height: 630 });

    const tagOg = tagMeta.openGraph as unknown as {
      images?: Array<{ url?: string; width?: number; height?: number }>;
    };
    expect(tagOg.images?.[0]?.url).toBe("/brand/og-logo-1200x630.png");
    expect(tagOg.images?.[0]).toMatchObject({ width: 1200, height: 630 });
    const tagTwitter = tagMeta.twitter as unknown as { images?: Array<{ url?: string }> };
    expect(tagTwitter.images?.[0]?.url).toBe("/brand/og-logo-1200x630.png");
    expect(JSON.stringify(tagMeta)).not.toContain("/api/og/");
  });

  it("tag mỏng/author thiếu bio: production noindex,follow; ngoài production noindex,nofollow", () => {
    const thinProd = buildTaxonomyMetadata({
      data: THIN_TAG,
      siteUrl: SITE,
      siteIndexable: true,
    });
    expect(thinProd.robots).toBe(ROBOTS_NOINDEX_FOLLOW);
    expect(thinProd.alternates?.canonical).toBe(`${SITE}/tag/nhat-ky`);

    const thinStaging = buildTaxonomyMetadata({
      data: THIN_TAG,
      siteUrl: SITE,
      siteIndexable: false,
    });
    expect(thinStaging.robots).toBe(ROBOTS_NOINDEX_NOFOLLOW);

    const authorNoBio = buildTaxonomyMetadata({
      data: AUTHOR_NO_BIO,
      siteUrl: SITE,
      siteIndexable: true,
    });
    expect(authorNoBio.robots).toBe(ROBOTS_NOINDEX_FOLLOW);

    const categoryStaging = buildTaxonomyMetadata({
      data: CAT_PAGE_1,
      siteUrl: SITE,
      siteIndexable: false,
    });
    expect(categoryStaging.robots).toBe(ROBOTS_NOINDEX_NOFOLLOW);
  });

  it("metadata not found luôn noindex, nofollow", () => {
    expect(buildTaxonomyNotFoundMetadata("category")).toMatchObject({
      title: "Không tìm thấy chuyên mục",
      robots: { index: false, follow: false },
    });
    expect(buildTaxonomyNotFoundMetadata("tag").title).toBe("Không tìm thấy thẻ chủ đề");
    expect(buildTaxonomyNotFoundMetadata("author").title).toBe("Không tìm thấy tác giả");
  });
});

describe("Taxonomy JSON-LD — CollectionPage/ProfilePage, chỉ node có dữ liệu thật (P2-06)", () => {
  it("category đủ điều kiện: CollectionPage + ItemList (bài của trang) + BreadcrumbList", () => {
    const built = buildCollectionPageJsonLd({ siteUrl: SITE, data: CAT_PAGE_1 });
    expect(built).not.toBeNull();
    const graph = built as TaxonomyJsonLdGraph;
    expect(graph["@context"]).toBe("https://schema.org");
    expect(graph["@graph"].map((node) => node["@type"])).toEqual([
      "Organization",
      "WebSite",
      "CollectionPage",
      "ItemList",
      "BreadcrumbList",
    ]);
    expect(nodeByType(graph, "Organization")?.["@id"]).toBe(`${SITE}/#organization`);
    expect(nodeByType(graph, "WebSite")).toMatchObject({
      "@id": `${SITE}/#website`,
      url: `${SITE}/`,
      publisher: { "@id": `${SITE}/#organization` },
    });

    const page = nodeByType(graph, "CollectionPage");
    const pageUrl = `${SITE}/chu-de/cong-nghe`;
    expect(page).toMatchObject({
      "@id": `${pageUrl}#collection`,
      url: pageUrl,
      name: "Công nghệ",
      description: CATEGORY.description,
      inLanguage: "vi-VN",
      mainEntity: { "@id": `${pageUrl}#itemlist` },
    });

    const list = nodeByType(graph, "ItemList");
    expect(list).toMatchObject({
      "@id": `${pageUrl}#itemlist`,
      numberOfItems: 10,
      itemListOrder: "https://schema.org/ItemListOrderAscending",
    });
    const items = list?.itemListElement as Array<{
      position: number;
      url: string;
      name: string;
    }>;
    expect(items).toHaveLength(10);
    expect(items[0]).toEqual({
      "@type": "ListItem",
      position: 1,
      url: `${SITE}/bai-viet/bai-so-01`,
      name: "Bài số 01",
    });
    expect(items[9]?.position).toBe(10);

    const breadcrumb = nodeByType(graph, "BreadcrumbList");
    expect(breadcrumb?.["@id"]).toBe(`${pageUrl}#breadcrumb`);
    const crumbs = breadcrumb?.itemListElement as Array<{
      position: number;
      name: string;
      item?: string;
    }>;
    expect(crumbs.map((crumb) => crumb.position)).toEqual([1, 2]);
    expect(crumbs[0]).toMatchObject({ name: "Trang chủ", item: `${SITE}/` });
    expect(crumbs[1]).toMatchObject({ name: "Công nghệ" });
    expect(crumbs[1]?.item).toBeUndefined();

    expect(graph["@graph"].every((node) => !("@context" in node))).toBe(true);
    expect(JSON.stringify(built)).not.toContain("aggregateRating");
    noEmptyFields(built, "category");
  });

  it("?page=2 dùng URL/canonical trang 2; ItemList chỉ gồm bài trang hiện tại", () => {
    const graph = buildCollectionPageJsonLd({ siteUrl: SITE, data: CAT_PAGE_2 });
    const pageUrl = `${SITE}/chu-de/cong-nghe?page=2`;
    expect(nodeByType(graph as TaxonomyJsonLdGraph, "CollectionPage")?.url).toBe(pageUrl);
    expect(nodeByType(graph as TaxonomyJsonLdGraph, "CollectionPage")?.["@id"]).toBe(
      `${pageUrl}#collection`,
    );
    const list = nodeByType(graph as TaxonomyJsonLdGraph, "ItemList");
    expect(list?.numberOfItems).toBe(2);
    const items = list?.itemListElement as Array<{ url: string; position: number }>;
    expect(items.map((item) => [item.position, item.url])).toEqual([
      [1, `${SITE}/bai-viet/bai-so-11`],
      [2, `${SITE}/bai-viet/bai-so-12`],
    ]);
    expect(nodeByType(graph as TaxonomyJsonLdGraph, "BreadcrumbList")?.["@id"]).toBe(
      `${pageUrl}#breadcrumb`,
    );
  });

  it("tag đủ điều kiện dùng CollectionPage; tag mỏng/thiếu mô tả không xuất schema", () => {
    const graph = buildCollectionPageJsonLd({ siteUrl: SITE, data: TAG_PAGE });
    expect(nodeByType(graph as TaxonomyJsonLdGraph, "CollectionPage")?.["@id"]).toBe(
      `${SITE}/tag/matcha#collection`,
    );
    expect(nodeByType(graph as TaxonomyJsonLdGraph, "BreadcrumbList")).toBeTruthy();
    expect(buildCollectionPageJsonLd({ siteUrl: SITE, data: THIN_TAG })).toBeNull();
    expect(buildCollectionPageJsonLd({ siteUrl: SITE, data: NO_DESC_TAG })).toBeNull();
    expect(buildTaxonomyJsonLd({ siteUrl: SITE, data: THIN_TAG })).toBeNull();
  });

  it("author đủ điều kiện: ProfilePage + Person đủ name/image/description/sameAs/knowsAbout + BreadcrumbList", () => {
    const built = buildAuthorProfileJsonLd({ siteUrl: SITE, data: AUTHOR_PAGE });
    expect(built).not.toBeNull();
    const graph = built as TaxonomyJsonLdGraph;
    expect(graph["@graph"].map((node) => node["@type"])).toEqual([
      "Organization",
      "WebSite",
      "ProfilePage",
      "Person",
      "BreadcrumbList",
    ]);
    const authorUrl = `${SITE}/tac-gia/bien-tap-vien-mau`;
    const personId = `${authorUrl}#person`;
    const page = nodeByType(graph, "ProfilePage");
    expect(page).toMatchObject({
      "@id": `${authorUrl}#profile`,
      url: authorUrl,
      name: "Biên tập viên mẫu",
      description: PROFILE.bio,
      inLanguage: "vi-VN",
      mainEntity: { "@id": personId },
    });
    const person = nodeByType(graph, "Person");
    expect(person).toEqual({
      "@type": "Person",
      "@id": personId,
      name: "Biên tập viên mẫu",
      url: authorUrl,
      description: PROFILE.bio,
      image: {
        "@type": "ImageObject",
        url: `${SITE}/mascot/matchi-face-512.png`,
        width: 512,
        height: 512,
      },
      sameAs: ["https://facebook.com/mau", "https://linkedin.com/in/mau"],
      knowsAbout: ["Công nghệ", "Trí tuệ nhân tạo"],
    });
    const breadcrumb = nodeByType(graph, "BreadcrumbList");
    expect(breadcrumb?.["@id"]).toBe(`${authorUrl}#breadcrumb`);
    expect(JSON.stringify(built)).not.toContain("javascript:");
    noEmptyFields(built, "author");
  });

  it("Person bỏ field rỗng (không avatar/social/expertise) và không xuất schema khi chưa đủ điều kiện", () => {
    const bare = buildAuthorPageData(
      {
        profile: {
          ...PROFILE,
          avatar: null,
          expertise: [],
          socialLinks: null,
        },
        posts: POSTS.slice(0, 1),
      },
      { now: NOW },
    );
    const graph = buildAuthorProfileJsonLd({ siteUrl: SITE, data: bare });
    const person = nodeByType(graph as TaxonomyJsonLdGraph, "Person");
    expect(person).toBeDefined();
    expect(person?.image).toBeUndefined();
    expect(person?.sameAs).toBeUndefined();
    expect(person?.knowsAbout).toBeUndefined();
    expect(Object.keys(person ?? {}).sort()).toEqual([
      "@id",
      "@type",
      "description",
      "name",
      "url",
    ]);
    noEmptyFields(graph, "bare-author");

    expect(buildAuthorProfileJsonLd({ siteUrl: SITE, data: AUTHOR_NO_BIO })).toBeNull();
    expect(buildAuthorProfileJsonLd({ siteUrl: SITE, data: AUTHOR_NO_POSTS })).toBeNull();
    expect(buildTaxonomyJsonLd({ siteUrl: SITE, data: AUTHOR_NO_BIO })).toBeNull();
  });

  it("author nhiều trang: ProfilePage/Person giữ URL hồ sơ gốc, canonical trang nằm ở ProfilePage", () => {
    const page2 = buildAuthorPageData(AUTHOR_BASE, { page: 2, now: NOW });
    const graph = buildAuthorProfileJsonLd({ siteUrl: SITE, data: page2 });
    const authorUrl = `${SITE}/tac-gia/bien-tap-vien-mau`;
    expect(nodeByType(graph as TaxonomyJsonLdGraph, "ProfilePage")).toMatchObject({
      "@id": `${authorUrl}?page=2#profile`,
      url: `${authorUrl}?page=2`,
      mainEntity: { "@id": `${authorUrl}#person` },
    });
    expect(nodeByType(graph as TaxonomyJsonLdGraph, "Person")?.["@id"]).toBe(`${authorUrl}#person`);
  });
});

describe("TaxonomyPageView — SSR, phân trang, empty state & JSON-LD (P2-06)", () => {
  const categoryMarkup = render(<TaxonomyPageView data={CAT_PAGE_1} siteUrl={SITE} today={NOW} />);
  const page2Markup = render(<TaxonomyPageView data={CAT_PAGE_2} siteUrl={SITE} today={NOW} />);
  const tagMarkup = render(<TaxonomyPageView data={TAG_PAGE} siteUrl={SITE} today={NOW} />);
  const thinTagMarkup = render(<TaxonomyPageView data={THIN_TAG} siteUrl={SITE} today={NOW} />);
  const authorMarkup = render(<TaxonomyPageView data={AUTHOR_PAGE} siteUrl={SITE} today={NOW} />);

  it("category: một main, một h1, breadcrumb, lưới thẻ sheet, phân trang crawl được, bản tin, footer", () => {
    expect(categoryMarkup).toContain('<main id="main-content"');
    expect((categoryMarkup.match(/<main\b/g) ?? []).length).toBe(1);
    expect((categoryMarkup.match(/<h1\b/g) ?? []).length).toBe(1);
    expect(categoryMarkup).toContain('aria-label="Đường dẫn"');
    expect(categoryMarkup).toContain("Trang chủ");
    expect(categoryMarkup).toContain("Chuyên mục");
    expect(categoryMarkup).toContain("Công nghệ");
    expect(categoryMarkup).toContain(CATEGORY.description);
    expect(categoryMarkup).toContain("12 bài viết · Trang 1/2");
    expect(categoryMarkup).toContain('id="taxonomy-posts-title"');
    expect(categoryMarkup).toContain("Bài viết trong chuyên mục");
    expect((categoryMarkup.match(/data-variant="sheet"/g) ?? []).length).toBe(10);
    expect(categoryMarkup).toContain('href="/bai-viet/bai-so-01"');
    expect(categoryMarkup).not.toContain('href="/bai-viet/bai-so-11"');

    expect(categoryMarkup).toContain('aria-label="Phân trang bài viết trong chuyên mục"');
    expect(categoryMarkup).toContain('aria-current="page"');
    expect(categoryMarkup).toContain('href="/chu-de/cong-nghe?page=2"');
    expect(categoryMarkup).not.toContain("?page=1");
    expect(categoryMarkup).not.toContain('rel="prev"');
    expect(categoryMarkup).toContain('aria-disabled="true"');
    expect(categoryMarkup).toContain('rel="next"');
    expect(categoryMarkup).toContain("Trang sau");

    expect(categoryMarkup).toContain('id="ban-tin"');
    expect(categoryMarkup).toContain('type="email"');
    expect(categoryMarkup).toContain("wordmark-horizontal");
    expect(categoryMarkup).toContain("sleep-footer");
    expect(categoryMarkup).toContain('aria-current="page"');
  });

  it("trang 2: có link Trang trước về trang 1 không kèm ?page, trang hiện tại 2, prev/next đúng", () => {
    expect((page2Markup.match(/data-variant="sheet"/g) ?? []).length).toBe(2);
    expect(page2Markup).toContain('href="/chu-de/cong-nghe"');
    expect(page2Markup).toContain('rel="prev"');
    expect(page2Markup).not.toContain('href="/chu-de/cong-nghe?page=2"');
    expect(page2Markup).not.toContain('rel="next"');
    expect(page2Markup).toContain("12 bài viết · Trang 2/2");
    expect(page2Markup).not.toContain("?page=1");
    const paginationMarkup = page2Markup.slice(
      page2Markup.indexOf('aria-label="Phân trang bài viết trong chuyên mục"'),
    );
    const current = /<span aria-current="page"[^>]*>([\s\S]*?)<\/span>/.exec(paginationMarkup);
    expect(current?.[1]?.trim()).toBe("2");
  });

  it("nhúng đúng một JSON-LD @graph CollectionPage/ItemList/BreadcrumbList, breadcrumb không trùng schema", () => {
    expect(categoryMarkup.match(/<script type="application\/ld\+json">/g)).toHaveLength(1);
    const data = jsonLdFrom(categoryMarkup);
    expect(data["@graph"].map((node) => node["@type"])).toEqual([
      "Organization",
      "WebSite",
      "CollectionPage",
      "ItemList",
      "BreadcrumbList",
    ]);
    expect(nodeByType(data, "CollectionPage")?.["@id"]).toBe(`${SITE}/chu-de/cong-nghe#collection`);
    expect(nodeByType(jsonLdFrom(page2Markup), "CollectionPage")?.url).toBe(
      `${SITE}/chu-de/cong-nghe?page=2`,
    );
  });

  it("tag đủ điều kiện có schema; tag mỏng vẫn render bài nhưng KHÔNG xuất JSON-LD", () => {
    expect(tagMarkup).toContain("<h1");
    expect(tagMarkup).toContain("Thẻ chủ đề");
    expect(tagMarkup).toContain("Bài viết gắn thẻ");
    expect(tagMarkup).toContain("12 bài viết · Trang 1/2");
    expect(nodeByType(jsonLdFrom(tagMarkup), "CollectionPage")).toBeDefined();
    expect(tagMarkup).toContain('aria-label="Phân trang bài viết gắn thẻ"');

    expect(thinTagMarkup).toContain("Nhật ký");
    expect(thinTagMarkup).toContain("2 bài viết");
    expect(thinTagMarkup).not.toContain("Trang 1/");
    expect(thinTagMarkup).not.toContain('aria-label="Phân trang');
    expect(thinTagMarkup).not.toContain('rel="next"');
    expect(thinTagMarkup).not.toContain('rel="prev"');
    expect(thinTagMarkup.match(/<script type="application\/ld\+json">/g)).toBeNull();
    expect(thinTagMarkup).not.toContain("CollectionPage");
    expect(thinTagMarkup).toContain('id="ban-tin"');
  });

  it("author: hồ sơ có avatar, bio, lĩnh vực, social thật; Person khớp; fallback mặt Matchi", () => {
    expect(authorMarkup).toContain("Biên tập viên mẫu");
    expect(authorMarkup).toContain(PROFILE.bio as string);
    expect(authorMarkup).toContain("matchi-face-512.png");
    expect(authorMarkup).toContain('alt="Ảnh đại diện mẫu"');
    expect(authorMarkup).toContain("Công nghệ");
    expect(authorMarkup).toContain("Trí tuệ nhân tạo");
    expect(authorMarkup).toContain('href="https://facebook.com/mau"');
    expect(authorMarkup).toContain('href="https://linkedin.com/in/mau"');
    expect(authorMarkup).not.toContain("javascript:");
    expect(authorMarkup).toContain('target="_blank"');
    expect(authorMarkup).toContain('rel="noopener noreferrer"');
    expect(authorMarkup).not.toContain("mở tab mới</a>");
    expect(authorMarkup).toContain("mở tab mới)");
    expect(authorMarkup).toContain("Bài viết của tác giả");
    expect(authorMarkup).toContain("12 bài viết · Trang 1/2");
    expect(authorMarkup).toContain('href="/tac-gia/bien-tap-vien-mau?page=2"');

    const graph = jsonLdFrom(authorMarkup);
    expect(graph["@graph"].map((node) => node["@type"])).toEqual([
      "Organization",
      "WebSite",
      "ProfilePage",
      "Person",
      "BreadcrumbList",
    ]);
    expect(authorMarkup.match(/<script type="application\/ld\+json">/g)).toHaveLength(1);

    const fallback = render(
      <TaxonomyPageView
        data={buildAuthorPageData(
          {
            profile: {
              ...PROFILE,
              bio: "",
              avatar: null,
              socialLinks: null,
              expertise: [],
            },
            posts: [],
          },
          { now: NOW },
        )}
        siteUrl={SITE}
        today={NOW}
      />,
    );
    expect(fallback).toContain("matchi-face.svg");
    expect(fallback).toContain("Chưa có bài nào của tác giả này");
    expect(fallback).not.toContain('aria-label="Liên kết của tác giả"');
    expect(fallback).not.toContain('aria-label="Lĩnh vực theo dõi"');
    expect(fallback.match(/<script type="application\/ld\+json">/g)).toBeNull();
  });

  it("danh sách rỗng: EmptyState có Matchi, không có lưới bài/phân trang, vẫn đủ khung trang", () => {
    const empty = buildCategoryPageData(
      { category: { ...CATEGORY, slug: "trong", name: "Chuyên mục trống" }, posts: [] },
      { now: NOW },
    );
    const markup = render(<TaxonomyPageView data={empty} siteUrl={SITE} today={NOW} />);
    expect(markup).toContain("matchi-scene-search-empty.svg");
    expect(markup).toContain("Chưa có bài trong chuyên mục này");
    expect(markup).toContain("Về trang chủ");
    expect(markup).not.toContain('id="taxonomy-posts-title"');
    expect(markup).not.toContain('aria-label="Phân trang');
    expect(markup).not.toContain('data-variant="sheet"');
    expect(markup).toContain("Chưa có bài viết");
    expect(markup.match(/<script type="application\/ld\+json">/g)).toBeNull();
    expect(markup).toContain('id="ban-tin"');
    expect(markup).toContain("wordmark-horizontal");
  });

  it("không rò rỉ markup khi tiêu đề/mô tả chứa thẻ script", () => {
    const injected = buildCategoryPageData(
      {
        category: {
          ...CATEGORY,
          name: "</script><script>alert(1)</script>",
          description: "<img src=x onerror=alert(1)>",
        },
        posts: [POSTS[0] as TaxonomyPostRecord],
      },
      { now: NOW },
    );
    const markup = render(<TaxonomyPageView data={injected} siteUrl={SITE} today={NOW} />);
    expect((markup.match(/<script/g) ?? []).length).toBeLessThanOrEqual(1);
    expect(markup).not.toContain("</script><script>alert(1)</script>");
    expect(markup).not.toContain("<img src=x onerror=alert(1)>");
    expect(markup).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });
});

describe("Taxonomy rewrite & route/loader contract (P2-06)", () => {
  it("taxonomyPagedPath: chỉ rewrite ?page=N (N≥2) của đúng 3 nhóm route sang /trang/N", () => {
    expect(taxonomyPagedPath("/chu-de/cong-nghe", "2")).toBe("/chu-de/cong-nghe/trang/2");
    expect(taxonomyPagedPath("/tag/matcha", "12")).toBe("/tag/matcha/trang/12");
    expect(taxonomyPagedPath("/tac-gia/bien-tap-vien-mau", "3")).toBe(
      "/tac-gia/bien-tap-vien-mau/trang/3",
    );
    expect(taxonomyPagedPath("/chu-de/cong-nghe", "9999999999")).toBe(
      "/chu-de/cong-nghe/trang/9999999999",
    );

    for (const invalid of ["1", "0", "-2", "02", "2.5", "2a", "", " ", null, undefined]) {
      expect(taxonomyPagedPath("/chu-de/cong-nghe", invalid), String(invalid)).toBeNull();
    }
    expect(taxonomyPagedPath("/chu-de/cong-nghe", "12345678901")).toBeNull();
    for (const pathname of [
      "/",
      "/chu-de",
      "/chu-de/",
      "/chu-de/Cong-Nghe",
      "/chu-de/a_b",
      "/chu-de/cong-nghe/trang/2",
      "/bai-viet/bai-so-01",
      "/tag/a--b",
    ]) {
      expect(taxonomyPagedPath(pathname, "2"), pathname).toBeNull();
    }
  });

  it("proxy rewrite nội bộ, matcher 3 nhóm route; base route không đọc searchParams để giữ ISR", () => {
    const proxySource = read("src", "proxy.ts");
    expect(proxySource).toContain('from "next/server"');
    expect(proxySource).toContain("taxonomyPagedPath");
    expect(proxySource).toContain("NextResponse.rewrite");
    expect(proxySource).toContain('url.searchParams.delete("page")');
    expect(proxySource).toContain("export const config");
    expect(proxySource).toContain('"/chu-de/:path*"');
    expect(proxySource).toContain('"/tag/:path*"');
    expect(proxySource).toContain('"/tac-gia/:path*"');

    for (const [dir, kind, loader, lister] of [
      ["chu-de", "category", "getCategoryPage", "getCategorySlugs"],
      ["tag", "tag", "getTagPage", "getTagSlugs"],
      ["tac-gia", "author", "getAuthorPage", "getAuthorSlugs"],
    ] as const) {
      const base = read("src", "app", dir, "[slug]", "page.tsx");
      expect(base, dir).toContain("export const revalidate = 300");
      expect(base, dir).toContain("generateStaticParams");
      expect(base, dir).toContain("generateMetadata");
      expect(base, dir).toContain(lister);
      expect(base, dir).toContain(loader);
      expect(base, dir).toContain("notFound()");
      expect(base, dir).toContain("siteIsIndexable");
      expect(base, dir).toContain("buildTaxonomyMetadata");
      expect(base, dir).not.toContain("searchParams");
      expect(base, dir).not.toContain('"use client"');

      const paged = read("src", "app", dir, "[slug]", "trang", "[page]", "page.tsx");
      expect(paged, `${dir}/trang`).toContain("export const revalidate = 300");
      expect(paged, `${dir}/trang`).toContain("export const dynamicParams = true");
      expect(paged, `${dir}/trang`).toContain("parsePositiveInt");
      expect(paged, `${dir}/trang`).toContain(`${loader}(slug, requested)`);
      expect(paged, `${dir}/trang`).toContain("notFound()");
      expect(paged, `${dir}/trang`).toContain("generateMetadata");
      expect(paged, `${dir}/trang`).not.toContain('"use client"');
      expect(kind.length).toBeGreaterThan(0);
    }
  });

  it("loader: ISR 300s, tag posts/sitemap + category/tag/author theo slug, chỉ log tên lỗi", () => {
    const queriesSource = read("src", "features", "taxonomy", "queries.ts");
    expect(queriesSource).toContain("TAXONOMY_REVALIDATE_SECONDS = 300");
    expect(queriesSource).toContain('TAXONOMY_BASE_CACHE_TAGS = ["posts", "sitemap"]');
    expect(queriesSource).toContain("`category:${slug}`");
    expect(queriesSource).toContain("`tag:${slug}`");
    expect(queriesSource).toContain("`author:${slug}`");
    expect(queriesSource).toContain("unstable_cache");
    expect(queriesSource).toContain('eq(posts.status, "published")');
    expect(queriesSource).toContain('eq(posts.visibility, "public")');
    expect(queriesSource).toContain("publishedAt} <= now()");
    expect(queriesSource).toContain("buildCategoryPageData");
    expect(queriesSource).toContain("buildTagPageData");
    expect(queriesSource).toContain("buildAuthorPageData");
    expect(queriesSource).toContain("error.name");
    expect(queriesSource).not.toContain("error.message");
    expect(queriesSource).not.toContain("console.log");
    expect(queriesSource).not.toContain("Promise.all(");
  });

  it("view server thuần, dùng token/Breadcrumb/Pagination/EmptyState/JsonLd, không hard-code màu", () => {
    const view = read("src", "features", "taxonomy", "taxonomy-page.tsx");
    expect(view).not.toContain('"use client"');
    expect(view).not.toContain("dangerouslySetInnerHTML");
    expect(view).toContain("includeJsonLd={false}");
    expect(view).toContain("<Pagination");
    expect(view).toContain("<EmptyState");
    expect(view).toContain("<JsonLd data={jsonLd} />");
    expect(view).toContain('scene="search-empty"');
    expect(view).toContain('aria-label="Lĩnh vực theo dõi"');
    expect(view).toContain('aria-label="Liên kết của tác giả"');

    const files = [
      "src/components/editorial/pagination.tsx",
      "src/features/taxonomy/model.ts",
      "src/features/taxonomy/metadata.ts",
      "src/features/taxonomy/queries.ts",
      "src/features/taxonomy/rewrite.ts",
      "src/features/taxonomy/taxonomy-page.tsx",
      "src/features/seo/taxonomy-jsonld.ts",
      "src/proxy.ts",
    ];
    const forbidden = [/#[0-9a-f]{3,8}\b/i, /\brgba?\(/i, /\bhsla?\(/i];
    for (const file of files) {
      const source = read(...file.split("/"));
      for (const pattern of forbidden) {
        expect(source, `${file} matches ${pattern}`).not.toMatch(pattern);
      }
      expect(source, file).not.toMatch(/\bnew Date\(/);
      expect(source, file).not.toMatch(
        /\b(?:bg|text|border)-(?:white|black|slate|gray|zinc|neutral|stone|red|green|blue|amber|yellow)-\d{2,3}\b/,
      );
      expect(source, file).not.toMatch(/\brounded-(?:2xl|3xl)\b/);
      expect(source, file).not.toContain('from "radix-ui"');
    }
    const pagination = read("src", "components", "editorial", "pagination.tsx");
    expect(pagination).toContain("aria-current");
    expect(pagination).toContain("buildPageHref");
    expect(pagination).toContain('rel="prev"');
    expect(pagination).toContain('rel="next"');
    expect(pagination).toContain("motion-safe:transition-colors");
    const editorialIndex = read("src", "components", "editorial", "index.ts");
    expect(editorialIndex).toContain("Pagination");
  });
});
