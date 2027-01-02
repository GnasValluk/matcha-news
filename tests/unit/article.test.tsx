import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import axe from "axe-core";
import { JSDOM, VirtualConsole } from "jsdom";
import { describe, expect, it } from "vitest";
import {
  ArticleHeader,
  AuthorCard,
  Figure,
  Prose,
  PullQuote,
  ReadingProgress,
  RelatedPosts,
  SaveButton,
  ShareBar,
  Sidenote,
  SourceList,
  buildShareTargets,
} from "@/components/article";
import {
  ARTICLE_TYPE_LABELS,
  buildArticleBreadcrumbs,
  buildArticlePageData,
  createEmptyArticleResult,
  detectDropCap,
  getArticleRobots,
  selectRelatedPosts,
  toAbsoluteUrl,
} from "@/features/article/model";
import { ArticlePageView } from "@/features/article/article-page";
import type {
  ArticleDetail,
  ArticleRecord,
  ArticleTagRecord,
  RelatedPostRecord,
} from "@/features/article/types";
import { buildArticleJsonLd, getArticleSchemaType } from "@/features/seo/article-jsonld";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");
const render = (element: ReactElement): string => renderToStaticMarkup(element);

const NOW = "2026-12-22T05:00:00.000Z";
const PUBLISHED = "2026-12-20T03:00:00.000Z"; // 10:00 20/12/2026 giờ VN
const UPDATED = "2026-12-21T04:30:00.000Z"; // 11:30 21/12/2026 giờ VN

const DOC = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text: "Matcha là thức uống quen thuộc của nhiều người." }],
    },
    {
      type: "heading",
      attrs: { level: 2 },
      content: [{ type: "text", text: "Vì sao ủ chậm?" }],
    },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Đọc thêm " },
        {
          type: "text",
          text: "tài liệu mở",
          marks: [{ type: "link", attrs: { href: "https://vi.wikipedia.org/wiki/Matcha" } }],
        },
        { type: "text", text: " để hiểu thêm." },
      ],
    },
    {
      type: "blockquote",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Chậm mà chắc." }] }],
    },
    {
      type: "callout",
      attrs: { tone: "warning", title: "Lưu ý" },
      content: [{ type: "paragraph", content: [{ type: "text", text: "Đây là bài mẫu." }] }],
    },
    {
      type: "sidenote",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Ghi chú nhỏ bên lề." }] }],
    },
    {
      type: "bulletList",
      content: [
        {
          type: "listItem",
          content: [{ type: "paragraph", content: [{ type: "text", text: "Ý một" }] }],
        },
      ],
    },
  ],
};

const TAGS: ArticleTagRecord[] = [
  { id: "t1", slug: "matcha", name: "Matcha" },
  { id: "t2", slug: "doi-song", name: "Đời sống" },
];

const ARTICLE_ROW: ArticleRecord = {
  id: "post-1",
  slug: "bai-mau-matcha",
  title: "Bài mẫu về matcha",
  dek: "Đoạn mở đầu ngắn gọn cho bài viết.",
  excerpt: "Trích đoạn dự phòng.",
  contentJson: DOC,
  toc: [{ id: "cu", text: "Mục cũ", level: 2 }],
  readingMinutes: 6,
  articleType: "news",
  status: "published",
  visibility: "public",
  publishedAt: PUBLISHED,
  contentUpdatedAt: UPDATED,
  noindex: false,
  seoTitle: "Tiêu đề SEO riêng",
  seoDescription: "Mô tả SEO riêng cho bài viết.",
  focusKeyword: "matcha",
  secondaryKeywords: ["trà xanh", "Matcha", "  "],
  canonicalUrl: null,
  keyTakeaways: [{ text: "Điểm một" }, { text: " " }, { text: "Điểm hai" }],
  faq: [
    { question: "Uống matcha buổi nào?", answer: "Buổi sáng hoặc đầu giờ chiều." },
    { question: "Chỉ có câu hỏi?", answer: "" },
  ],
  sources: [
    {
      title: "Tài liệu tham khảo",
      url: "https://example.org/tai-lieu",
      publisher: "Nhà xuất bản Mẫu",
      accessed_at: "2026-12-19T00:00:00.000Z",
    },
    { title: "Nguy hiểm", url: "javascript:alert(1)" },
    { title: "Nội bộ", url: "/bai-viet/khac" },
  ],
  category: { id: "c1", slug: "doi-song", name: "Đời sống" },
  author: {
    id: "u1",
    slug: "bien-tap-vien-mau",
    displayName: "Biên tập viên mẫu",
    bio: "Phụ trách mảng đời sống của tòa soạn.",
    expertise: ["Đời sống", "Ẩm thực"],
    socialLinks: {
      facebook: "https://facebook.com/mau",
      x: "javascript:alert(1)",
      website: "/no",
    },
    avatar: {
      url: "/mascot/matchi-face-512.png",
      altText: "Ảnh đại diện mẫu",
      width: 512,
      height: 512,
    },
  },
  cover: {
    url: "/illustrations/covers/cover-matcha-cup.svg",
    altText: "Minh hoạ chén matcha",
    caption: "Chén matcha trong quán mẫu",
    credit: "Minh hoạ: Matcha @ News",
    width: 1600,
    height: 900,
  },
  og: {
    url: "/illustrations/og/cover-matcha-cup-og.png",
    altText: "Ảnh chia sẻ bài mẫu",
    credit: "Minh hoạ: Matcha @ News",
    width: 1200,
    height: 630,
  },
  tagIds: ["t1"],
};

function relatedRow(
  overrides: Partial<RelatedPostRecord> & Pick<RelatedPostRecord, "id" | "slug">,
): RelatedPostRecord {
  return {
    title: `Bài ${overrides.slug}`,
    dek: `Mở đầu ${overrides.slug}`,
    excerpt: `Trích ${overrides.slug}`,
    status: "published",
    visibility: "public",
    publishedAt: "2026-12-21T02:00:00.000Z",
    readingMinutes: 4,
    categoryId: "c1",
    categorySlug: "doi-song",
    categoryName: "Đời sống",
    authorName: "Biên tập viên mẫu",
    coverUrl: "/illustrations/covers/cover-matcha-cup.svg",
    coverAlt: `Ảnh ${overrides.slug}`,
    coverCredit: "Minh hoạ: Matcha @ News",
    tagIds: [],
    ...overrides,
  };
}

const RELATED_ROWS: RelatedPostRecord[] = [
  relatedRow({ id: "r1", slug: "cung-chu-de-va-tag", tagIds: ["t1"] }),
  relatedRow({
    id: "r2",
    slug: "cung-chu-de",
    publishedAt: "2026-12-22T02:00:00.000Z",
  }),
  relatedRow({
    id: "r3",
    slug: "chi-cung-tag",
    categoryId: "c2",
    categorySlug: "cong-nghe",
    categoryName: "Công nghệ",
    tagIds: ["t1"],
    publishedAt: "2026-12-22T03:00:00.000Z",
  }),
  relatedRow({
    id: "r4",
    slug: "khong-lien-quan",
    categoryId: "c2",
    categorySlug: "cong-nghe",
    categoryName: "Công nghệ",
  }),
  relatedRow({ id: "r5", slug: "ban-nhap", status: "draft", tagIds: ["t1"] }),
  relatedRow({ id: "r6", slug: "rieng-tu", visibility: "private", tagIds: ["t1"] }),
  relatedRow({
    id: "r7",
    slug: "hen-gio",
    publishedAt: "2026-12-30T00:00:00.000Z",
    tagIds: ["t1"],
  }),
  relatedRow({ id: "post-1", slug: "bai-hien-tai", tagIds: ["t1"] }),
];

const RESULT = buildArticlePageData(
  { article: ARTICLE_ROW, tags: TAGS, related: RELATED_ROWS },
  { now: NOW },
);
const ARTICLE = RESULT.article as ArticleDetail;

function jsonLdFrom(markup: string): {
  "@context": string;
  "@graph": Array<Record<string, unknown>>;
} {
  const match = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(markup);
  expect(match?.[1], "JSON-LD script").toBeTruthy();
  return JSON.parse(match?.[1] ?? "{}") as {
    "@context": string;
    "@graph": Array<Record<string, unknown>>;
  };
}

describe("Article page model — hàm thuần (P2-05)", () => {
  it("map bài published/public thành ArticleDetail đầy đủ, render lại HTML an toàn từ contentJson", () => {
    expect(RESULT.dataAvailable).toBe(true);
    expect(ARTICLE.href).toBe("/bai-viet/bai-mau-matcha");
    expect(ARTICLE.articleType).toBe("news");
    expect(ARTICLE.publishedAt).toBe(PUBLISHED);
    expect(ARTICLE.updatedAt).toBe(UPDATED);
    expect(ARTICLE.isUpdated).toBe(true);
    expect(ARTICLE.readingMinutes).toBe(6);
    expect(ARTICLE.contentVersion).toBe(1);
    const versioned = buildArticlePageData(
      { article: { ...ARTICLE_ROW, contentVersion: 7 }, tags: TAGS, related: [] },
      { now: NOW },
    );
    expect(versioned.article?.contentVersion).toBe(7);
    const clampedVersion = buildArticlePageData(
      { article: { ...ARTICLE_ROW, contentVersion: 0 }, tags: TAGS, related: [] },
      { now: NOW },
    );
    expect(clampedVersion.article?.contentVersion).toBe(1);
    expect(ARTICLE.dropCap).toBe(true);
    expect(ARTICLE.contentHtml).toContain("<h2");
    expect(ARTICLE.contentHtml).toContain("Vì sao ủ chậm?");
    expect(ARTICLE.contentHtml).toContain('class="callout callout--warning"');
    expect(ARTICLE.contentHtml).toContain('class="sidenote"');
    expect(ARTICLE.contentHtml).toContain('target="_blank" rel="noopener noreferrer"');
    expect(ARTICLE.toc).toHaveLength(1);
    expect(ARTICLE.toc[0]?.text).toBe("Vì sao ủ chậm?");
    expect(ARTICLE.toc[0]?.level).toBe(2);
    // Dùng renderer từ contentJson, không dùng toc cũ đã lưu.
    expect(ARTICLE.toc.some((entry) => entry.text === "Mục cũ")).toBe(false);

    expect(ARTICLE.category).toEqual({
      slug: "doi-song",
      name: "Đời sống",
      href: "/chu-de/doi-song",
    });
    expect(ARTICLE.tags).toEqual([
      { slug: "matcha", name: "Matcha", href: "/tag/matcha" },
      { slug: "doi-song", name: "Đời sống", href: "/tag/doi-song" },
    ]);
    expect(ARTICLE.author.href).toBe("/tac-gia/bien-tap-vien-mau");
    expect(ARTICLE.author.socialLinks).toEqual([
      { label: "Facebook", href: "https://facebook.com/mau" },
    ]);
    expect(ARTICLE.cover?.width).toBe(1600);
    expect(ARTICLE.og?.width).toBe(1200);
    expect(ARTICLE.keyTakeaways).toEqual(["Điểm một", "Điểm hai"]);
    expect(ARTICLE.faq).toEqual([
      { question: "Uống matcha buổi nào?", answer: "Buổi sáng hoặc đầu giờ chiều." },
    ]);
    expect(ARTICLE.sources).toEqual([
      {
        title: "Tài liệu tham khảo",
        url: "https://example.org/tai-lieu",
        publisher: "Nhà xuất bản Mẫu",
        accessedAt: "2026-12-19T00:00:00.000Z",
      },
    ]);
    expect(ARTICLE.keywords).toEqual(["Matcha", "Đời sống", "trà xanh"]);
    expect(ARTICLE.canonicalUrl).toBe("/bai-viet/bai-mau-matcha");
    expect(ARTICLE.noindex).toBe(false);
    expect(ARTICLE.seoTitle).toBe("Tiêu đề SEO riêng");
    expect(ARTICLE.seoDescription).toBe("Mô tả SEO riêng cho bài viết.");
  });

  it("loại bài draft/private/hẹn giờ/ngày sai và bài chưa đủ điều kiện hiển thị", () => {
    for (const patched of [
      { status: "draft" },
      { visibility: "private" },
      { publishedAt: "2026-12-25T00:00:00.000Z" },
      { publishedAt: null },
      { publishedAt: "không-phải-ngày" },
    ]) {
      const result = buildArticlePageData(
        {
          article: { ...ARTICLE_ROW, ...patched },
          tags: TAGS,
          related: [],
        },
        { now: NOW },
      );
      expect(result.article, JSON.stringify(patched)).toBeNull();
    }
    expect(createEmptyArticleResult()).toEqual({
      article: null,
      related: [],
      dataAvailable: false,
    });
  });

  it("chống XSS: node lạ làm rỗng nội dung, chữ chứa thẻ bị escape, HTML lưu sẵn không được tin dùng", () => {
    const invalid = buildArticlePageData(
      {
        article: {
          ...ARTICLE_ROW,
          contentJson: {
            type: "doc",
            content: [{ type: "script", content: [{ type: "text", text: "alert(1)" }] }],
          },
          contentHtml: "<p>HTML lưu sẵn</p><script>alert(1)</script>",
        },
        tags: [],
        related: [],
      },
      { now: NOW },
    );
    expect(invalid.article?.contentHtml).toBe("");
    expect(invalid.article?.dropCap).toBe(false);
    expect(invalid.article?.contentHtml).not.toContain("HTML lưu sẵn");

    const escaped = buildArticlePageData(
      {
        article: {
          ...ARTICLE_ROW,
          contentJson: {
            type: "doc",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "<script>alert(1)</script> Ủ trà" }],
              },
              {
                type: "paragraph",
                content: [{ type: "text", text: "<img src=x onerror=alert(1)>" }],
              },
            ],
          },
        },
        tags: [],
        related: [],
      },
      { now: NOW },
    );
    expect(escaped.article?.contentHtml).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(escaped.article?.contentHtml).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(escaped.article?.contentHtml).not.toContain("<script>");
    expect(escaped.article?.contentHtml).not.toContain("<img");

    // URL ảnh nguy hiểm (javascript:) bị allowlist từ chối → cả doc không hợp lệ, không render gì.
    const badImage = buildArticlePageData(
      {
        article: {
          ...ARTICLE_ROW,
          contentJson: {
            type: "doc",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Đoạn an toàn" }],
              },
              {
                type: "image",
                attrs: { src: "javascript:alert(1)", alt: "Ảnh xấu" },
              },
            ],
          },
        },
        tags: [],
        related: [],
      },
      { now: NOW },
    );
    expect(badImage.article?.contentHtml).toBe("");
    expect(badImage.article?.contentHtml).not.toContain("javascript:");
  });

  it("drop cap chỉ bật khi khối mở đầu là đoạn văn bắt đầu bằng chữ cái Unicode (kể cả tiếng Việt)", () => {
    expect(
      detectDropCap({
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "Ủ trà" }] }],
      }),
    ).toBe(true);
    expect(
      detectDropCap({
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "“Trích dẫn”" }] }],
      }),
    ).toBe(false);
    expect(
      detectDropCap({
        type: "doc",
        content: [
          { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Mở đầu" }] },
        ],
      }),
    ).toBe(false);
    expect(
      detectDropCap({
        type: "doc",
        content: [
          {
            type: "callout",
            content: [{ type: "paragraph", content: [{ type: "text", text: "Lưu ý" }] }],
          },
        ],
      }),
    ).toBe(false);
    expect(detectDropCap(null)).toBe(false);
  });

  it("fallback toc đã lưu khi thiếu contentJson; cờ cập nhật chỉ bật khi content_updated_at muộn hơn", () => {
    const fallback = buildArticlePageData(
      {
        article: {
          ...ARTICLE_ROW,
          contentJson: null,
          toc: [
            { id: "a", text: "Mục A", level: 2 },
            { id: "a", text: "Trùng", level: 2 },
            { id: "b", text: "Mục B", level: 5 },
            { id: "", text: "Rỗng", level: 3 },
          ],
          contentUpdatedAt: PUBLISHED,
          canonicalUrl: "javascript:alert(1)",
        },
        tags: [],
        related: [],
      },
      { now: NOW },
    );
    expect(fallback.article?.contentHtml).toBe("");
    expect(fallback.article?.toc).toEqual([{ id: "a", text: "Mục A", level: 2 }]);
    expect(fallback.article?.isUpdated).toBe(false);
    expect(fallback.article?.canonicalUrl).toBe("/bai-viet/bai-mau-matcha");
  });

  it("canonical bài viết được làm sạch utm/fbclid/hash/dấu / thừa; giữ canonical tuyệt đối hợp lệ", () => {
    const withTracking = buildArticlePageData(
      {
        article: {
          ...ARTICLE_ROW,
          canonicalUrl:
            "https://matchanews.example/bai-viet/bai-mau-matcha/?utm_source=fb&utm_medium=social&fbclid=abc#tom-tat",
        },
        tags: [],
        related: [],
      },
      { now: NOW },
    );
    expect(withTracking.article?.canonicalUrl).toBe(
      "https://matchanews.example/bai-viet/bai-mau-matcha",
    );

    const relative = buildArticlePageData(
      {
        article: {
          ...ARTICLE_ROW,
          canonicalUrl: "/bai-viet/bai-khac/?utm_campaign=x&gclid=1",
        },
        tags: [],
        related: [],
      },
      { now: NOW },
    );
    expect(relative.article?.canonicalUrl).toBe("/bai-viet/bai-khac");

    const emptyCanonical = buildArticlePageData(
      {
        article: { ...ARTICLE_ROW, canonicalUrl: "   " },
        tags: [],
        related: [],
      },
      { now: NOW },
    );
    expect(emptyCanonical.article?.canonicalUrl).toBe("/bai-viet/bai-mau-matcha");
  });

  it("chọn bài liên quan: ưu tiên cùng chuyên mục + nhiều tag chung, loại trùng/bài hiện tại/bài chưa publish", () => {
    const related = selectRelatedPosts(
      RELATED_ROWS,
      { id: "post-1", categoryId: "c1", tagIds: ["t1"] },
      { now: NOW },
    );
    expect(related.map((item) => item.id)).toEqual(["r1", "r2", "r3"]);
    expect(related[0]).toMatchObject({
      href: "/bai-viet/cung-chu-de-va-tag",
      category: { name: "Đời sống", href: "/chu-de/doi-song" },
      author: "Biên tập viên mẫu",
      readingMinutes: 4,
      image: {
        src: "/illustrations/covers/cover-matcha-cup.svg",
        alt: "Ảnh cung-chu-de-va-tag",
        credit: "Minh hoạ: Matcha @ News",
      },
    });
    expect(RESULT.related).toHaveLength(3);
    expect(
      selectRelatedPosts(
        RELATED_ROWS,
        { id: "post-1", categoryId: "c1", tagIds: ["t1"] },
        { now: NOW, limit: 1 },
      ),
    ).toHaveLength(1);
  });

  it("robots: non-production noindex,nofollow; bài noindex dùng noindex,follow; còn lại index,follow", () => {
    expect(getArticleRobots({ articleNoindex: false, siteIndexable: false })).toEqual({
      index: false,
      follow: false,
    });
    expect(getArticleRobots({ articleNoindex: true, siteIndexable: false })).toEqual({
      index: false,
      follow: false,
    });
    expect(getArticleRobots({ articleNoindex: true, siteIndexable: true })).toEqual({
      index: false,
      follow: true,
    });
    expect(getArticleRobots({ articleNoindex: false, siteIndexable: true })).toEqual({
      index: true,
      follow: true,
    });
  });

  it("ghép URL tuyệt đối, breadcrumb và nhãn loại bài", () => {
    expect(toAbsoluteUrl("https://matchanews.example///", "/bai-viet/mot")).toBe(
      "https://matchanews.example/bai-viet/mot",
    );
    expect(toAbsoluteUrl("https://matchanews.example", "https://khac.example/a")).toBe(
      "https://khac.example/a",
    );
    expect(toAbsoluteUrl("https://matchanews.example", "bai-viet/mot")).toBe(
      "https://matchanews.example/bai-viet/mot",
    );
    expect(buildArticleBreadcrumbs(ARTICLE)).toEqual([
      { label: "Trang chủ", href: "/" },
      { label: "Đời sống", href: "/chu-de/doi-song" },
      { label: ARTICLE.title },
    ]);
    expect(Object.keys(ARTICLE_TYPE_LABELS)).toHaveLength(6);
    expect(ARTICLE_TYPE_LABELS.news).toBe("Thời sự");
  });
});

describe("Article JSON-LD — NewsArticle/BlogPosting, ngày +07:00, ảnh tuyệt đối (P2-05)", () => {
  it("bài thời sự dùng NewsArticle, các loại khác dùng BlogPosting", () => {
    expect(getArticleSchemaType("news")).toBe("NewsArticle");
    for (const type of ["explainer", "feature", "opinion", "radar", "evergreen"] as const) {
      expect(getArticleSchemaType(type)).toBe("BlogPosting");
    }
  });

  it("dựng @graph đủ node, @id ổn định, ngày offset +07:00, keywords/articleSection, FAQPage khi có FAQ", () => {
    const built = buildArticleJsonLd({
      siteUrl: "https://matchanews.example///",
      article: ARTICLE,
      breadcrumbs: buildArticleBreadcrumbs(ARTICLE),
    });
    expect(built["@context"]).toBe("https://schema.org");
    const graph = built["@graph"];
    const byType = (type: string) => graph.find((node) => node["@type"] === type);
    const pageUrl = "https://matchanews.example/bai-viet/bai-mau-matcha";

    expect(byType("Organization")?.["@id"]).toBe("https://matchanews.example/#organization");
    expect(byType("WebSite")?.["@id"]).toBe("https://matchanews.example/#website");
    expect(byType("Organization")?.logo).toBeTruthy();

    const articleNode = byType("NewsArticle");
    expect(articleNode?.["@id"]).toBe(`${pageUrl}#article`);
    expect(articleNode?.url).toBe(pageUrl);
    expect(articleNode?.headline).toBe(ARTICLE.title);
    expect(articleNode?.datePublished).toBe("2026-12-20T10:00:00+07:00");
    expect(articleNode?.dateModified).toBe("2026-12-21T11:30:00+07:00");
    expect(articleNode?.articleSection).toBe("Đời sống");
    expect(articleNode?.keywords).toBe("Matcha, Đời sống, trà xanh");
    expect(articleNode?.inLanguage).toBe("vi-VN");
    expect(articleNode?.publisher).toEqual({ "@id": "https://matchanews.example/#organization" });
    expect(articleNode?.author).toEqual({
      "@id": "https://matchanews.example/tac-gia/bien-tap-vien-mau#person",
    });
    expect(articleNode?.image).toEqual({ "@id": `${pageUrl}#primaryimage` });

    const person = byType("Person");
    expect(person?.["@id"]).toBe("https://matchanews.example/tac-gia/bien-tap-vien-mau#person");
    expect(person?.name).toBe("Biên tập viên mẫu");
    expect(person?.sameAs).toEqual(["https://facebook.com/mau"]);
    expect(person?.knowsAbout).toEqual(["Đời sống", "Ẩm thực"]);

    const image = byType("ImageObject");
    expect(image?.["@id"]).toBe(`${pageUrl}#primaryimage`);
    expect(image?.url).toBe("https://matchanews.example/illustrations/og/cover-matcha-cup-og.png");
    expect(Number(image?.width)).toBeGreaterThanOrEqual(1200);
    expect(image?.creditText).toBe("Minh hoạ: Matcha @ News");

    const breadcrumb = byType("BreadcrumbList");
    expect(breadcrumb?.["@id"]).toBe(`${pageUrl}#breadcrumb`);
    const items = breadcrumb?.itemListElement as Array<{
      position: number;
      name: string;
      item?: string;
    }>;
    expect(items.map((item) => item.position)).toEqual([1, 2, 3]);
    expect(items[2]?.item).toBe(pageUrl);

    const faq = byType("FAQPage");
    expect(faq?.["@id"]).toBe(`${pageUrl}#faq`);
    const questions = faq?.mainEntity as Array<{ name: string }>;
    expect(questions).toHaveLength(1);

    // Không có field rỗng trong bất kỳ node nào.
    const walk = (value: unknown, at: string): void => {
      if (typeof value === "string") {
        expect(value.trim(), at).not.toBe("");
        return;
      }
      if (Array.isArray(value)) {
        expect(value.length, at).toBeGreaterThan(0);
        value.forEach((item, index) => walk(item, `${at}[${index}]`));
        return;
      }
      if (value && typeof value === "object") {
        for (const [key, child] of Object.entries(value)) walk(child, `${at}.${key}`);
      }
    };
    walk(built, "graph");
  });

  it("bỏ FAQPage khi không có FAQ thật, ảnh fallback 1200×630 khi thiếu ảnh đạt chuẩn", () => {
    const bare: ArticleDetail = {
      ...ARTICLE,
      articleType: "explainer",
      faq: [],
      og: undefined,
      cover: ARTICLE.cover ? { ...ARTICLE.cover, width: 800 } : undefined,
    };
    const built = buildArticleJsonLd({ siteUrl: "https://matchanews.example", article: bare });
    const graph = built["@graph"];
    expect(graph.some((node) => node["@type"] === "FAQPage")).toBe(false);
    expect(graph.some((node) => node["@type"] === "BreadcrumbList")).toBe(false);
    expect(graph.some((node) => node["@type"] === "BlogPosting")).toBe(true);
    const image = graph.find((node) => node["@type"] === "ImageObject");
    expect(image?.url).toBe("https://matchanews.example/brand/og-logo-1200x630.png");
    expect(Number(image?.width)).toBeGreaterThanOrEqual(1200);
    expect(JSON.stringify(built)).not.toContain("aggregateRating");
  });
});

describe("Article components — SSR & accessibility (P2-05)", () => {
  it("ArticleHeader: H1, dek, tác giả + avatar, ngày đăng/cập nhật <time>, phút đọc, nút lưu", () => {
    const markup = render(<ArticleHeader article={ARTICLE} />);
    expect(markup).toContain("<header");
    expect(markup).toContain("<h1");
    expect(markup).toContain('id="article-title"');
    expect(markup).toContain(ARTICLE.title);
    expect(markup).toContain(ARTICLE.dek);
    expect(markup).toContain('href="/chu-de/doi-song"');
    expect(markup).toContain("Thời sự");
    expect(markup).toContain('href="/tac-gia/bien-tap-vien-mau"');
    expect(markup).toContain("Biên tập viên mẫu");
    expect(markup).toContain("matchi-face-512.png");
    expect(markup).toContain('dateTime="2026-12-20T10:00:00+07:00"');
    expect(markup).toContain("Chủ Nhật, 20 tháng 12, 2026");
    expect(markup).toContain('dateTime="2026-12-21T11:30:00+07:00"');
    expect(markup).toContain("21/12/2026");
    expect(markup).toContain("6 phút đọc");
    expect(markup).toContain('aria-label="Lưu bài viết"');
    expect(markup).toContain('aria-pressed="false"');
    expect(markup).toContain("Lưu bài");

    const sample = render(
      <ArticleHeader
        article={{
          ...ARTICLE,
          noindex: true,
          articleType: "explainer",
          isUpdated: false,
          author: { ...ARTICLE.author, avatar: undefined },
        }}
      />,
    );
    expect(sample).toContain("Bài mẫu");
    expect(sample).not.toContain("Cập nhật");
    expect(sample).toContain("matchi-face.svg");
  });

  it("ReadingProgress là thanh aria-hidden 2px, chỉ cập nhật phía client", () => {
    const markup = render(<ReadingProgress targetId="article-body" />);
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain("reading-progress");
    expect(markup).toContain("reading-progress__bar");
    expect(markup).toContain("scaleX(0)");
    const source = read("src", "components", "article", "reading-progress.tsx");
    expect(source.startsWith('"use client";')).toBe(true);
    expect(source).not.toContain("prefers-reduced-motion");
    expect(source).not.toContain("new Date(");
  });

  it("Prose render HTML allowlist kèm class drop cap và không tự dựng HTML", () => {
    const markup = render(<Prose html='<p>Đoạn mở đầu</p><h2 id="a">Mục</h2>' dropCap />);
    expect(markup).toContain("article-prose");
    expect(markup).toContain("article-prose--dropcap");
    expect(markup).toContain("<p>Đoạn mở đầu</p>");
    expect(render(<Prose html="" />)).toBe("");
  });

  it("PullQuote, Sidenote, Figure, SourceList, AuthorCard, RelatedPosts render đúng cấu trúc", () => {
    const quote = render(<PullQuote cite="Tòa soạn mẫu">Chậm mà chắc.</PullQuote>);
    expect(quote).toContain("<figure");
    expect(quote).toContain("<blockquote");
    expect(quote).toContain("Chậm mà chắc.");
    expect(quote).toContain("<figcaption");
    expect(quote).toContain("pull-quote");

    const note = render(
      <Sidenote tape="matcha">
        <p>Ghi chú nhỏ.</p>
      </Sidenote>,
    );
    expect(note).toContain('aria-label="Ghi chú bên lề"');
    expect(note).toContain('aria-hidden="true"');
    expect(note).toContain("washi-tape--matcha");
    expect(note).toContain("Ghi chú nhỏ.");

    const figure = render(
      <Figure
        image={{
          src: "/illustrations/covers/cover-matcha-cup.svg",
          alt: "Minh hoạ chén matcha",
          width: 1600,
          height: 900,
          caption: "Chú thích ảnh",
          credit: "Minh hoạ: Matcha @ News",
        }}
        priority
      />,
    );
    expect(figure).toContain("<figure");
    expect(figure).toContain("<img");
    expect(figure).toContain('alt="Minh hoạ chén matcha"');
    expect(figure).toContain('width="1600"');
    expect(figure).toContain('height="900"');
    expect(figure).toContain("Chú thích ảnh");
    expect(figure).toContain("Minh hoạ: Matcha @ News");
    expect(figure).toMatch(/fetchpriority="high"/i);

    expect(render(<SourceList sources={[]} />)).toBe("");
    const sources = render(<SourceList sources={ARTICLE.sources} />);
    expect(sources).toContain("Nguồn &amp; đọc thêm");
    expect(sources).toContain("<ol");
    expect(sources).toContain('href="https://example.org/tai-lieu"');
    expect(sources).toContain('target="_blank"');
    expect(sources).toContain('rel="noopener noreferrer"');
    expect(sources).toContain("Nhà xuất bản Mẫu");
    expect(sources).toContain("Truy cập 19/12/2026");
    expect(sources).not.toContain("javascript:");

    const author = render(<AuthorCard author={ARTICLE.author} />);
    expect(author).toContain("Biên tập viên mẫu");
    expect(author).toContain(ARTICLE.author.bio as string);
    expect(author).toContain('href="/tac-gia/bien-tap-vien-mau"');
    expect(author).toContain("Ẩm thực");
    expect(author).toContain('href="https://facebook.com/mau"');
    expect(author).toContain('rel="noopener noreferrer"');

    expect(render(<RelatedPosts posts={[]} />)).toBe("");
    const related = render(<RelatedPosts posts={RESULT.related} />);
    expect(related).toContain("Bài liên quan");
    expect(related).toContain('href="/bai-viet/cung-chu-de-va-tag"');
    expect((related.match(/data-variant="sheet"/g) ?? []).length).toBe(3);
  });

  it("ShareBar render link chia sẻ không SDK + nút copy; SaveButton có trạng thái Đã lưu phía client", () => {
    const share = render(
      <ShareBar
        url="https://matchanews.example/bai-viet/bai-mau-matcha"
        title="Bài mẫu về matcha"
        layout="rail"
      />,
    );
    expect(share).toContain('role="group"');
    expect(share).toContain('aria-label="Chia sẻ bài viết"');
    expect(share).toContain('aria-label="Sao chép liên kết"');
    expect(share).toContain(
      "facebook.com/sharer/sharer.php?u=https%3A%2F%2Fmatchanews.example%2Fbai-viet%2Fbai-mau-matcha",
    );
    expect(share).toContain("x.com/intent/post?text=B%C3%A0i%20m%E1%BA%ABu%20v%E1%BB%81%20matcha");
    expect(share).toContain(
      "linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fmatchanews.example%2Fbai-viet%2Fbai-mau-matcha",
    );
    expect((share.match(/target="_blank"/g) ?? []).length).toBe(3);
    expect((share.match(/rel="noopener noreferrer"/g) ?? []).length).toBe(3);
    expect(share).not.toContain("Chia sẻ bằng ứng dụng khác");
    expect(share).not.toContain("facebook.net");
    expect(share).not.toContain("connect.facebook");

    const targets = buildShareTargets("https://matchanews.example/a b", "Tiêu đề & thử");
    expect(targets.facebook).toContain("u=https%3A%2F%2Fmatchanews.example%2Fa%20b");
    expect(targets.x).toContain("text=Ti%C3%AAu%20%C4%91%E1%BB%81%20%26%20th%E1%BB%AD");

    const saveInline = render(
      <SaveButton slug="bai-mau" title="Bài mẫu" href="/bai-viet/bai-mau" />,
    );
    expect(saveInline).toContain('aria-label="Lưu bài viết"');
    expect(saveInline).toContain('aria-pressed="false"');
    expect(saveInline).toContain("Lưu bài");
    const saveRail = render(
      <SaveButton slug="bai-mau" title="Bài mẫu" href="/bai-viet/bai-mau" variant="rail" />,
    );
    expect(saveRail).toContain('aria-label="Lưu bài viết"');
    expect(saveRail).toContain('aria-pressed="false"');

    const saveSource = read("src", "components", "article", "save-button.tsx");
    expect(saveSource).toContain('"use client"');
    expect(saveSource).toContain("localStorage");
    expect(saveSource).toContain("Đã lưu");
    expect(saveSource).not.toContain("new Date(");
  });
});

describe("ArticlePageView — SSR, bố cục & an toàn (P2-05)", () => {
  const markup = render(
    <ArticlePageView
      article={ARTICLE}
      related={RESULT.related}
      siteUrl="https://matchanews.example"
      today={NOW}
    />,
  );

  it("đúng một main, một h1, breadcrumb, ray chia sẻ/lưu, TOC accordion + desktop, thân bài, nguồn, FAQ, tác giả, liên quan, bản tin", () => {
    expect(markup).toContain('<main id="main-content"');
    expect((markup.match(/<main\b/g) ?? []).length).toBe(1);
    expect((markup.match(/<h1\b/g) ?? []).length).toBe(1);
    expect(markup).toContain('aria-label="Đường dẫn"');
    expect(markup).toContain('aria-label="Chia sẻ và lưu bài"');
    expect(markup).toContain("article-layout");
    expect(markup).toContain("article-prose--dropcap");
    expect(markup).toContain('id="article-body"');
    expect(markup).toContain("Điểm chính");
    expect(markup).toContain("Điểm một");
    expect(markup).toContain("Mục lục");
    expect(markup).toContain("lg:hidden");
    expect(markup).toContain("hidden lg:block");
    expect(markup).toContain("reading-progress");
    expect(markup).toContain("Nguồn &amp; đọc thêm");
    expect(markup).toContain("Câu hỏi thường gặp");
    expect(markup).toContain("Uống matcha buổi nào?");
    expect(markup).toContain("Tác giả");
    expect(markup).toContain("Bài liên quan");
    expect(markup).toContain('href="/bai-viet/cung-chu-de-va-tag"');
    expect((markup.match(/data-variant="sheet"/g) ?? []).length).toBe(3);
    expect(markup).toContain('id="ban-tin"');
    expect(markup).toContain('type="email"');
    expect(markup).toContain('href="/tag/matcha"');
    expect(markup).toContain("Chia sẻ trên Facebook");
    expect(markup).toContain("Sao chép liên kết");
    expect(markup).toContain('aria-label="Lưu bài viết"');
    expect(markup).toContain("wordmark-horizontal");
    expect(markup).toContain("sleep-footer");
    expect(markup).toContain("pb-16 lg:pb-0");
  });

  it("nhúng đúng một JSON-LD @graph gồm NewsArticle, Person, ImageObject, BreadcrumbList, Organization; không trùng breadcrumb", () => {
    const scripts = markup.match(/<script type="application\/ld\+json">/g) ?? [];
    expect(scripts).toHaveLength(1);
    const data = jsonLdFrom(markup);
    const types = data["@graph"].map((node) => node["@type"]);
    expect(types).toContain("NewsArticle");
    expect(types).toContain("Person");
    expect(types).toContain("ImageObject");
    expect(types).toContain("BreadcrumbList");
    expect(types).toContain("Organization");
    expect((types.filter((type) => type === "BreadcrumbList") ?? []).length).toBe(1);
    const articleNode = data["@graph"].find((node) => node["@type"] === "NewsArticle");
    expect(articleNode?.datePublished).toBe("2026-12-20T10:00:00+07:00");
    expect(articleNode?.dateModified).toBe("2026-12-21T11:30:00+07:00");
    const person = data["@graph"].find((node) => node["@type"] === "Person");
    expect(person?.["@id"]).toBe("https://matchanews.example/tac-gia/bien-tap-vien-mau#person");
  });

  it("không rò rỉ markup khi tiêu đề/nội dung chứa thẻ script", () => {
    const injected = render(
      <ArticlePageView
        article={{
          ...ARTICLE,
          title: "</script><script>alert(1)</script>",
          contentHtml: "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>",
        }}
        related={[]}
        siteUrl="https://matchanews.example"
        today={NOW}
      />,
    );
    const scripts = injected.match(/<script/g) ?? [];
    expect(scripts.length).toBeLessThanOrEqual(1);
    expect(injected).not.toContain("</script><script>alert(1)</script>");
    expect(injected).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("bài mẫu noindex: không bịa nguồn/FAQ, con dấu ghi rõ Bài mẫu", () => {
    const sample = buildArticlePageData(
      {
        article: {
          ...ARTICLE_ROW,
          noindex: true,
          faq: [],
          sources: [],
          keyTakeaways: [],
          contentJson: null,
          toc: [],
          contentUpdatedAt: null,
        },
        tags: [],
        related: [],
      },
      { now: NOW },
    ).article as ArticleDetail;
    const sampleMarkup = render(
      <ArticlePageView
        article={sample}
        related={[]}
        siteUrl="https://matchanews.example"
        today={NOW}
      />,
    );
    expect(sampleMarkup).toContain("Bài mẫu");
    expect(sampleMarkup).not.toContain("Nguồn &amp; đọc thêm");
    expect(sampleMarkup).not.toContain("Câu hỏi thường gặp");
    expect(sampleMarkup).not.toContain("Bài liên quan");
    expect(sampleMarkup).not.toContain("Điểm chính");
    expect(sampleMarkup).not.toContain('id="faq"');
    expect(sampleMarkup).toContain("Nội dung bài đang được hoàn thiện");
    const graph = jsonLdFrom(sampleMarkup)["@graph"];
    expect(graph.some((node) => node["@type"] === "FAQPage")).toBe(false);
  });
  it("không có vi phạm axe serious/critical trên HTML trang bài viết (jsdom + axe-core)", async () => {
    const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8" /><title>${ARTICLE.title} — Matcha @ News</title><meta name="robots" content="noindex, nofollow" /></head><body>${markup}</body></html>`;
    const dom = new JSDOM(html, {
      runScripts: "outside-only",
      pretendToBeVisual: true,
      url: "http://localhost/bai-viet/bai-mau-matcha",
      virtualConsole: new VirtualConsole(),
    });
    dom.window.document.elementFromPoint = () => null;
    dom.window.eval(axe.source);
    const axeWindow = dom.window as unknown as {
      axe: {
        run: (
          context: Document,
          options: { resultTypes: string[] },
        ) => Promise<{
          violations: Array<{ id: string; impact?: string | null; nodes: unknown[] }>;
        }>;
      };
    };
    const results = await axeWindow.axe.run(dom.window.document, {
      resultTypes: ["violations"],
    });
    const blocking = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    expect(blocking.map((violation) => violation.id)).toEqual([]);
    dom.window.close();
  });
});

describe("Article page — token, accessibility & contract guards (P2-05)", () => {
  const articleComponentDir = path.join(root, "src", "components", "article");
  const componentFiles = readdirSync(articleComponentDir).filter((file) =>
    /\.(ts|tsx)$/.test(file),
  );
  const componentSources = componentFiles.map((file) => ({
    file,
    source: read("src", "components", "article", file),
  }));
  const featureDir = path.join(root, "src", "features", "article");
  const featureFiles = readdirSync(featureDir).filter((file) => /\.(ts|tsx)$/.test(file));
  const featureSources = featureFiles
    .filter((file) => file !== "queries.ts")
    .map((file) => ({
      file,
      source: read("src", "features", "article", file),
    }));
  const queriesSource = read("src", "features", "article", "queries.ts");
  const jsonLdSource = read("src", "features", "seo", "article-jsonld.ts");
  const routeSource = read("src", "app", "bai-viet", "[slug]", "page.tsx");
  const articleCss = read("src", "styles", "article.css");
  const globalsCss = read("src", "app", "globals.css");

  it("chỉ dùng token — không hex/rgb/hsl, không palette thô, không bo góc khổng lồ, không new Date()", () => {
    const forbidden = [/#[0-9a-f]{3,8}\b/i, /\brgba?\(/i, /\bhsla?\(/i];
    for (const { file, source } of [...componentSources, ...featureSources]) {
      for (const pattern of forbidden) {
        expect(source, `${file} matches ${pattern}`).not.toMatch(pattern);
      }
      expect(source, file).not.toMatch(
        /\b(?:bg|text|border)-(?:white|black|slate|gray|zinc|neutral|stone|red|green|blue|amber|yellow)-\d{2,3}\b/,
      );
      expect(source, file).not.toMatch(/\brounded-(?:2xl|3xl)\b/);
      expect(source, file).not.toMatch(/from ["']radix-ui["']/);
      expect(source, file).not.toContain("new Date(");
    }
    for (const pattern of forbidden) {
      expect(queriesSource, "queries.ts").not.toMatch(pattern);
      expect(jsonLdSource, "article-jsonld.ts").not.toMatch(pattern);
      expect(articleCss, "article.css").not.toMatch(pattern);
    }
    expect(articleCss).not.toContain("url(");
    expect(articleCss).toContain("max-width: 68ch");
    expect(articleCss).toContain(".article-prose--dropcap > p:first-of-type::first-letter");
    expect(articleCss).toMatch(/@media \(min-width: 768px\)[\s\S]*article-prose--dropcap/);
    expect(articleCss).toContain("text-wrap: pretty");
    expect(articleCss).toContain(".reading-progress");
    expect(articleCss).toMatch(/@media \(min-width: 1024px\)[\s\S]*article-layout/);
    expect(articleCss).toContain("prefers-reduced-motion: reduce");
    expect(articleCss).toContain("var(--font-stack-display)");
    expect(articleCss).toContain("var(--color-note-surface)");
    expect(articleCss).not.toContain("Fraunces");
  });

  it("ships đủ component article, export qua barrel và đúng biên client/server", () => {
    const index = read("src", "components", "article", "index.ts");
    for (const name of [
      "ArticleHeader",
      "ReadingProgress",
      "Prose",
      "PullQuote",
      "Sidenote",
      "Figure",
      "SourceList",
      "AuthorCard",
      "RelatedPosts",
      "ShareBar",
      "SaveButton",
    ]) {
      expect(index, name).toContain(name);
    }
    const expectedFiles = [
      "article-header.tsx",
      "reading-progress.tsx",
      "prose.tsx",
      "pull-quote.tsx",
      "sidenote.tsx",
      "figure.tsx",
      "source-list.tsx",
      "author-card.tsx",
      "related-posts.tsx",
      "share-bar.tsx",
      "save-button.tsx",
      "index.ts",
    ];
    for (const file of expectedFiles) {
      expect(componentFiles.includes(file), file).toBe(true);
    }
    const clientFiles = new Set(["reading-progress.tsx", "share-bar.tsx", "save-button.tsx"]);
    for (const { file, source } of componentSources) {
      if (clientFiles.has(file)) {
        expect(source.startsWith('"use client";'), file).toBe(true);
      } else {
        expect(source, file).not.toContain('"use client"');
      }
    }
    const probe = renderToStaticMarkup(
      <ArticleHeader article={{ ...ARTICLE, title: "Kiểm tra $& $` $'" }} />,
    );
    expect(probe).toContain("Kiểm tra $&amp;");
    expect(read("src", "components", "article", "article-header.tsx")).not.toContain(
      "dangerouslySetInnerHTML",
    );
    const innerHtmlUsers = componentSources.filter(({ source }) =>
      source.includes("dangerouslySetInnerHTML"),
    );
    expect(innerHtmlUsers.map(({ file }) => file)).toEqual(["prose.tsx"]);

    const view = read("src", "features", "article", "article-page.tsx");
    expect(view.startsWith('"use client";')).toBe(false);
    expect(view).not.toContain('"use client"');
    expect(queriesSource).not.toContain('"use client"');
  });

  it("CSS bài viết được nhập sau editorial.css đúng một lần", () => {
    const matches = globalsCss.match(/@import "\.\.\/styles\/article\.css";/g) ?? [];
    expect(matches).toHaveLength(1);
    const editorialIndex = globalsCss.indexOf('@import "../styles/editorial.css";');
    const articleIndex = globalsCss.indexOf('@import "../styles/article.css";');
    expect(articleIndex).toBeGreaterThan(editorialIndex);
  });

  it("route /bai-viet/[slug]: ISR 300s, SSG slug đã publish, metadata canonical/OG/robots, notFound an toàn", () => {
    expect(routeSource).toContain("export const revalidate = 300");
    expect(routeSource).toContain("generateStaticParams");
    expect(routeSource).toContain("generateMetadata");
    expect(routeSource).toContain("getPublishedArticleSlugs");
    expect(routeSource).toContain("getArticleBySlug");
    expect(routeSource).toContain("notFound()");
    expect(routeSource).toContain("getArticleRobots");
    expect(routeSource).toContain("siteIsIndexable");
    expect(routeSource).toContain("buildArticleOgImageMeta");
    expect(routeSource).toContain("summary_large_image");
    expect(routeSource).not.toContain("BRAND_ASSETS");
    expect(routeSource).toContain("alternates: { canonical: article.canonicalUrl }");
    expect(routeSource).toContain("isAbsoluteHttpUrl(article.canonicalUrl)");
    expect(routeSource).toContain("absoluteSeoUrl(NEXT_PUBLIC_SITE_URL, article.canonicalUrl)");
    expect(routeSource).toContain('type: "article"');
    expect(routeSource).toContain("publishedTime: toSiteIsoString(article.publishedAt)");
    expect(routeSource).toContain("modifiedTime: toSiteIsoString(article.updatedAt)");
    expect(routeSource).toContain("robots");
    expect(routeSource).toContain("ArticlePageView");
    expect(routeSource).not.toContain("dangerouslySetInnerHTML");
    expect(routeSource).not.toContain('"use client"');
  });

  it("loader bài viết: ISR 300s, tag posts/sitemap/post:{id}, lọc published/public/now, chỉ log tên lỗi", () => {
    expect(queriesSource).toContain("ARTICLE_REVALIDATE_SECONDS = 300");
    expect(queriesSource).toContain('ARTICLE_BASE_CACHE_TAGS = ["posts", "sitemap"]');
    expect(queriesSource).toContain("`post:${postId}`");
    expect(queriesSource).toContain("unstable_cache");
    expect(queriesSource).toContain('eq(posts.status, "published")');
    expect(queriesSource).toContain('eq(posts.visibility, "public")');
    expect(queriesSource).toContain("publishedAt} <= now()");
    expect(queriesSource).toContain("buildArticlePageData");
    expect(queriesSource).toContain("error.name");
    expect(queriesSource).not.toContain("error.message");
    expect(queriesSource).not.toContain("console.log");
  });
});
