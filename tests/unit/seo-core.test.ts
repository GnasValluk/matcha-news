import { describe, expect, it } from "vitest";
import { STATIC_PAGES, STATIC_PAGE_PATHS } from "@/content/pages";
import {
  AI_SEARCH_CRAWLER_USER_AGENTS,
  AI_TRAINING_CRAWLER_USER_AGENTS,
  ROBOTS_DISALLOW_PATHS,
  buildRobotsConfig,
} from "@/lib/seo/robots";
import {
  NEWS_SITEMAP_NAMESPACE,
  SITEMAP_NAMESPACE,
  buildNewsSitemapXml,
  buildSitemapIndexXml,
  buildUrlSetXml,
} from "@/lib/seo/sitemap";
import {
  buildJsonFeed,
  buildRssXml,
  toRfc822Date,
  type FeedEntry,
} from "@/lib/seo/feeds";
import { absoluteSeoUrl, normalizeSiteOrigin } from "@/lib/seo/url";
import { escapeXml, sanitizeXmlText, wrapCdata } from "@/lib/seo/xml";
import {
  buildAuthorsSitemapXml,
  buildCategoriesSitemapXml,
  buildNewsSitemapXmlFromEntries,
  buildPagesSitemapUrls,
  buildPagesSitemapXml,
  buildPostsSitemapXml,
  buildSitemapIndex,
  latestIsoDate,
  SITEMAP_AUTHORS_PATH,
  SITEMAP_CATEGORIES_PATH,
  SITEMAP_CORE_PATHS,
  SITEMAP_NEWS_PATH,
  SITEMAP_PAGES_PATH,
  SITEMAP_POSTS_PATH,
} from "@/features/seo/sitemap-model";
import {
  buildSiteJsonFeed,
  buildSiteRssXml,
  renderFeedContentHtml,
  toFeedEntries,
  type FeedPostRecord,
} from "@/features/seo/feed-model";
import { buildLlmsTxt } from "@/features/seo/llms-model";
import { SITE_DESCRIPTION, SITE_NAME, SITE_SECTIONS, SITE_TAGLINE } from "@/lib/site";

const SITE = "https://matchanews.example";

function countMatches(value: string, pattern: RegExp): number {
  return value.match(pattern)?.length ?? 0;
}

describe("XML/URL helper — escape, CDATA và URL tuyệt đối (P2-10)", () => {
  it("escapeXml xử lý &, <, >, nháy đơn/kép và bỏ ký tự điều khiển C0 không hợp lệ", () => {
    expect(escapeXml(`<a href="x" data-y='z'>&`)).toBe(
      "&lt;a href=&quot;x&quot; data-y=&apos;z&apos;&gt;&amp;",
    );
    expect(sanitizeXmlText("a\u0000b\u000bc\td")).toBe("abc\td");
    expect(escapeXml("Matcha @ News")).toBe("Matcha @ News");
  });

  it("wrapCdata tách ]]> để không phá CDATA", () => {
    expect(wrapCdata("a]]>b")).toBe("<![CDATA[a]]]]><![CDATA[>b]]>");
    expect(wrapCdata("<p>Xin chào</p>")).toBe("<![CDATA[<p>Xin chào</p>]]>");
  });

  it("normalizeSiteOrigin/absoluteSeoUrl giữ đường dẫn feed/sitemap luôn tuyệt đối", () => {
    expect(normalizeSiteOrigin("https://matchanews.example///")).toBe(SITE);
    expect(absoluteSeoUrl("https://matchanews.example/", "/rss.xml")).toBe(`${SITE}/rss.xml`);
    expect(absoluteSeoUrl(SITE, "feed.json")).toBe(`${SITE}/feed.json`);
    expect(absoluteSeoUrl(SITE, "https://other.example/a")).toBe("https://other.example/a");
  });
});

describe("Sitemap XML builder thuần (docs/04 §2.3)", () => {
  it("urlset bỏ URL trùng/rỗng, lastmod ISO +07:00 khi hợp lệ và escape loc", () => {
    const xml = buildUrlSetXml({
      siteUrl: `${SITE}/`,
      urls: [
        { path: "/bai-viet/a", lastmod: "2026-12-22T03:00:00.000Z" },
        { path: "/bai-viet/a", lastmod: "2026-12-25T00:00:00.000Z" },
        { path: "   ", lastmod: "2026-12-22T03:00:00.000Z" },
        { path: "/bai-viet/b?x=1&y=2", lastmod: "không-phải-ngày" },
      ],
    });
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain(`<urlset xmlns="${SITEMAP_NAMESPACE}">`);
    expect(countMatches(xml, /<url>/g)).toBe(2);
    expect(xml).toContain(`<loc>${SITE}/bai-viet/a</loc>`);
    expect(xml).toContain("<lastmod>2026-12-22T10:00:00+07:00</lastmod>");
    expect(xml).not.toContain("2026-12-25T00:00:00");
    expect(xml).toContain(`<loc>${SITE}/bai-viet/b?x=1&amp;y=2</loc>`);
    expect(xml).not.toContain("<lastmod>không-phải-ngày</lastmod>");
  });

  it("sitemap index trỏ sitemap con tuyệt đối, bỏ lastmod rỗng", () => {
    const xml = buildSitemapIndexXml({
      siteUrl: SITE,
      sitemaps: [
        { path: "/sitemaps/pages.xml", lastmod: "2026-12-24T02:00:00.000Z" },
        { path: "/sitemaps/posts.xml", lastmod: null },
      ],
    });
    expect(xml).toContain(`<sitemapindex xmlns="${SITEMAP_NAMESPACE}">`);
    expect(xml).toContain(`<loc>${SITE}/sitemaps/pages.xml</loc>`);
    expect(xml).toContain("<lastmod>2026-12-24T09:00:00+07:00</lastmod>");
    expect(xml).toContain(`<loc>${SITE}/sitemaps/posts.xml</loc>`);
    expect(countMatches(xml, /<sitemap>/g)).toBe(2);
  });

  it("News sitemap có namespace news, publication name/language vi, ngày +07:00, tiêu đề escape", () => {
    const xml = buildNewsSitemapXml({
      siteUrl: SITE,
      items: [
        { path: "/bai-viet/tin-nong", title: "Tin & sự kiện <mới>", publishedAt: "2026-12-24T03:00:00.000Z" },
        { path: "/bai-viet/tin-nong", title: "Trùng", publishedAt: "2026-12-24T03:00:00.000Z" },
        { path: "/bai-viet/khong-ngay", title: "Thiếu ngày", publishedAt: "invalid" },
        { path: "/bai-viet/khong-tieu-de", title: "  ", publishedAt: "2026-12-24T03:00:00.000Z" },
      ],
    });
    expect(xml).toContain(`xmlns="${SITEMAP_NAMESPACE}"`);
    expect(xml).toContain(`xmlns:news="${NEWS_SITEMAP_NAMESPACE}"`);
    expect(countMatches(xml, /<url>/g)).toBe(1);
    expect(xml).toContain(`<loc>${SITE}/bai-viet/tin-nong</loc>`);
    expect(xml).toContain("<news:name>Matcha @ News</news:name>");
    expect(xml).toContain("<news:language>vi</news:language>");
    expect(xml).toContain("<news:publication_date>2026-12-24T10:00:00+07:00</news:publication_date>");
    expect(xml).toContain("<news:title>Tin &amp; sự kiện &lt;mới&gt;</news:title>");
    expect(xml).not.toContain("khong-ngay");
    expect(xml).not.toContain("<news:title>Trùng</news:title>");
  });

  it("latestIsoDate chọn ngày mới nhất trong Date/ISO và bỏ giá trị không hợp lệ", () => {
    expect(latestIsoDate(null, undefined, "invalid", "2026-12-20T00:00:00.000Z")).toBe(
      "2026-12-20T00:00:00.000Z",
    );
    expect(
      latestIsoDate(
        "2026-12-20T00:00:00.000Z",
        new Date("2026-12-24T02:00:00.000Z"),
        "2026-12-22T00:00:00.000Z",
      ),
    ).toBe("2026-12-24T02:00:00.000Z");
    expect(latestIsoDate(null, "bad")).toBeNull();
  });
});

describe("Sitemap pages/posts/categories/authors/news model (P2-10)", () => {
  it("pages gồm 2 route lõi (không lastmod) + 4 trang tĩnh kèm lastmod thật", () => {
    const urls = buildPagesSitemapUrls();
    expect(urls).toHaveLength(SITEMAP_CORE_PATHS.length + STATIC_PAGES.length);
    expect(urls.slice(0, SITEMAP_CORE_PATHS.length)).toEqual([
      { path: "/" },
      { path: "/xu-huong" },
    ]);
    const staticUrls = urls.slice(SITEMAP_CORE_PATHS.length);
    expect(staticUrls.map((url) => url.path)).toEqual([...STATIC_PAGE_PATHS]);
    for (const page of STATIC_PAGES) {
      expect(staticUrls.find((url) => url.path === page.path)?.lastmod).toBe(page.updatedAt);
    }

    const xml = buildPagesSitemapXml(SITE);
    expect(xml).toContain(`<loc>${SITE}/</loc>`);
    expect(xml).toContain(`<loc>${SITE}/xu-huong</loc>`);
    for (const path of STATIC_PAGE_PATHS) {
      expect(xml).toContain(`<loc>${SITE}${path}</loc>`);
    }
    expect(countMatches(xml, /<url>/g)).toBe(6);
  });

  it("posts/categories/authors bỏ slug không hợp lệ và dùng đúng tiền tố URL", () => {
    const posts = buildPostsSitemapXml(SITE, [
      { slug: "bai-viet-a", lastmod: "2026-12-22T03:00:00.000Z" },
      { slug: "Bad Slug", lastmod: "2026-12-22T03:00:00.000Z" },
      { slug: "bai-viet-b", lastmod: null },
    ]);
    expect(posts).toContain(`<loc>${SITE}/bai-viet/bai-viet-a</loc>`);
    expect(posts).toContain(`<loc>${SITE}/bai-viet/bai-viet-b</loc>`);
    expect(posts).not.toContain("Bad");
    expect(countMatches(posts, /<url>/g)).toBe(2);

    const categories = buildCategoriesSitemapXml(SITE, [
      { slug: "cong-nghe", lastmod: "2026-12-21T03:00:00.000Z" },
      { slug: "Sai Slug", lastmod: null },
    ]);
    expect(categories).toContain(`<loc>${SITE}/chu-de/cong-nghe</loc>`);
    expect(countMatches(categories, /<url>/g)).toBe(1);

    const authors = buildAuthorsSitemapXml(SITE, [
      { slug: "bien-tap-vien-mau", lastmod: null },
      { slug: "x", lastmod: "2026-12-21T03:00:00.000Z" },
    ]);
    expect(authors).toContain(`<loc>${SITE}/tac-gia/bien-tap-vien-mau</loc>`);
    expect(authors).toContain(`<loc>${SITE}/tac-gia/x</loc>`);
    expect(authors).toContain("<lastmod>2026-12-21T10:00:00+07:00</lastmod>");
    expect(authors).toContain(
      `  <url>\n    <loc>${SITE}/tac-gia/bien-tap-vien-mau</loc>\n  </url>`,
    );
  });

  it("news entries bỏ slug/hiệu đề/ngày không hợp lệ", () => {
    const xml = buildNewsSitemapXmlFromEntries(SITE, [
      { slug: "tin-a", title: "Tin A", publishedAt: "2026-12-24T03:00:00.000Z" },
      { slug: "Bad", title: "Sai slug", publishedAt: "2026-12-24T03:00:00.000Z" },
      { slug: "tin-b", title: "", publishedAt: "2026-12-24T03:00:00.000Z" },
      { slug: "tin-c", title: "Thiếu ngày", publishedAt: null },
    ]);
    expect(countMatches(xml, /<url>/g)).toBe(1);
    expect(xml).toContain("<news:title>Tin A</news:title>");
  });

  it("sitemap index có đủ 5 sitemap con; lastmod pages lấy từ STATIC_PAGES khi không truyền", () => {
    const xml = buildSitemapIndex(SITE, {
      posts: "2026-12-22T03:00:00.000Z",
      categories: null,
      authors: null,
      news: null,
    });
    for (const path of [
      SITEMAP_PAGES_PATH,
      SITEMAP_POSTS_PATH,
      SITEMAP_CATEGORIES_PATH,
      SITEMAP_AUTHORS_PATH,
      SITEMAP_NEWS_PATH,
    ]) {
      expect(xml).toContain(`<loc>${SITE}${path}</loc>`);
    }
    expect(countMatches(xml, /<sitemap>/g)).toBe(5);
    expect(xml).toContain("<lastmod>2026-12-22T10:00:00+07:00</lastmod>");
    const pagesLastmod = latestIsoDate(...STATIC_PAGES.map((page) => page.updatedAt));
    expect(pagesLastmod).not.toBeNull();
  });
});

describe("RSS 2.0 + JSON Feed 1.1 builder thuần (P2-10)", () => {
  const ENTRIES: FeedEntry[] = [
    {
      path: "/bai-viet/bai-moi",
      title: "Bài mới & <nổi bật>",
      summary: "Tóm tắt ngắn",
      contentHtml: "<p>Nội dung <strong>đầy đủ</strong></p>",
      contentText: "Nội dung đầy đủ",
      publishedAt: "2026-12-22T03:00:00.000Z",
      updatedAt: "2026-12-23T03:00:00.000Z",
      authorName: "Biên tập viên mẫu",
      categoryName: "Công nghệ",
      tags: ["Công nghệ", "AI", "AI"],
    },
    {
      path: "/bai-viet/bai-cu",
      title: "Bài cũ",
      summary: "Tóm tắt cũ",
      publishedAt: "2026-12-20T03:00:00.000Z",
      updatedAt: null,
      authorName: "",
      categoryName: "",
    },
    { path: "/bai-viet/thieu-ngay", title: "Thiếu ngày", publishedAt: "invalid" },
    { path: "/bai-viet/bai-moi", title: "Trùng URL", publishedAt: "2026-12-22T03:00:00.000Z" },
  ];

  it("toRfc822Date trả RFC 822/1123 theo GMT hoặc null", () => {
    expect(toRfc822Date("2026-12-22T03:00:00.000Z")).toBe("Tue, 22 Dec 2026 03:00:00 GMT");
    expect(toRfc822Date("invalid")).toBeNull();
  });

  it("RSS 2.0: channel, atom:link self, canonical link/guid, pubDate RFC 822, content:encoded CDATA", () => {
    const xml = buildRssXml({
      siteUrl: `${SITE}/`,
      siteName: SITE_NAME,
      description: SITE_DESCRIPTION,
      entries: ENTRIES,
    });
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain('xmlns:atom="http://www.w3.org/2005/Atom"');
    expect(xml).toContain('xmlns:content="http://purl.org/rss/1.0/modules/content/"');
    expect(xml).toContain(`<atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml" />`);
    expect(xml).toContain(`<link>${SITE}/</link>`);
    expect(xml).toContain(`<title>${escapeXml(SITE_NAME)}</title>`);
    expect(xml).toContain("<language>vi</language>");
    expect(xml).toContain("<lastBuildDate>Wed, 23 Dec 2026 03:00:00 GMT</lastBuildDate>");
    expect(countMatches(xml, /<item>/g)).toBe(2);

    expect(xml).toContain("<title>Bài mới &amp; &lt;nổi bật&gt;</title>");
    expect(xml).toContain(`<link>${SITE}/bai-viet/bai-moi</link>`);
    expect(xml).toContain(
      `<guid isPermaLink="true">${SITE}/bai-viet/bai-moi</guid>`,
    );
    expect(xml).toContain("<pubDate>Tue, 22 Dec 2026 03:00:00 GMT</pubDate>");
    expect(xml).toContain("<dc:creator>Biên tập viên mẫu</dc:creator>");
    expect(xml).toContain("<category>Công nghệ</category>");
    expect(xml).toContain("<description>Tóm tắt ngắn</description>");
    expect(xml).toContain(
      "<content:encoded><![CDATA[<p>Nội dung <strong>đầy đủ</strong></p>]]></content:encoded>",
    );
    expect(xml).not.toContain("Trùng URL");
    expect(xml).not.toContain("thieu-ngay");
  });

  it("JSON Feed 1.1 dùng cùng item, URL tuyệt đối, ngày +07:00, tags dedupe", () => {
    const feed = buildJsonFeed({
      siteUrl: SITE,
      siteName: SITE_NAME,
      description: SITE_DESCRIPTION,
      entries: ENTRIES,
    });
    expect(feed.version).toBe("https://jsonfeed.org/version/1.1");
    expect(feed.title).toBe(SITE_NAME);
    expect(feed.home_page_url).toBe(`${SITE}/`);
    expect(feed.feed_url).toBe(`${SITE}/feed.json`);
    expect(feed.description).toBe(SITE_DESCRIPTION);
    expect(feed.language).toBe("vi");
    expect(feed.items).toHaveLength(2);

    expect(feed.items[0]).toEqual({
      id: `${SITE}/bai-viet/bai-moi`,
      url: `${SITE}/bai-viet/bai-moi`,
      title: "Bài mới & <nổi bật>",
      summary: "Tóm tắt ngắn",
      content_html: "<p>Nội dung <strong>đầy đủ</strong></p>",
      content_text: "Nội dung đầy đủ",
      date_published: "2026-12-22T10:00:00+07:00",
      date_modified: "2026-12-23T10:00:00+07:00",
      authors: [{ name: "Biên tập viên mẫu" }],
      tags: ["Công nghệ", "AI"],
    });
    // Item cũ: không có tác giả/tag/nội dung → bỏ field rỗng, date_modified = published.
    expect(feed.items[1]).toEqual({
      id: `${SITE}/bai-viet/bai-cu`,
      url: `${SITE}/bai-viet/bai-cu`,
      title: "Bài cũ",
      summary: "Tóm tắt cũ",
      content_text: "Tóm tắt cũ",
      date_published: "2026-12-20T10:00:00+07:00",
      date_modified: "2026-12-20T10:00:00+07:00",
    });
  });
});

describe("Feed model từ bài DB: render lại Tiptap an toàn, bỏ bài lỗi (P2-10)", () => {
  const DOC = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Xin chào " },
          { type: "text", text: "bạn đọc", marks: [{ type: "bold" }] },
        ],
      },
    ],
  };

  const RECORD: FeedPostRecord = {
    id: "post-1",
    slug: "bai-mau",
    title: "Bài mẫu",
    dek: "Dek dự phòng",
    excerpt: "Trích đoạn",
    contentJson: DOC,
    contentText: "  Xin chào bạn đọc  ",
    publishedAt: "2026-12-22T03:00:00.000Z",
    contentUpdatedAt: null,
    categoryName: "Đời sống",
    categorySlug: "doi-song",
    authorName: "Tác giả mẫu",
    tags: ["Matcha"],
  };

  it("renderFeedContentHtml chỉ nhận Tiptap doc hợp lệ, không nhận HTML thô", () => {
    expect(renderFeedContentHtml(DOC)).toBe("<p>Xin chào <strong>bạn đọc</strong></p>");
    expect(renderFeedContentHtml(null)).toBe("");
    expect(renderFeedContentHtml({ type: "doc", content: [{ type: "script" }] })).toBe("");
    expect(renderFeedContentHtml("<p>HTML thô</p>")).toBe("");
  });

  it("toFeedEntries: summary fallback dek, updatedAt fallback published, bỏ slug/ngày sai", () => {
    const entries = toFeedEntries([
      RECORD,
      {
        ...RECORD,
        id: "post-2",
        slug: "bai-khong-excerpt",
        excerpt: "  ",
        contentJson: null,
        contentText: "",
      },
      { ...RECORD, id: "post-3", slug: "Bad Slug" },
      { ...RECORD, id: "post-4", slug: "bai-khong-ngay", publishedAt: null },
    ]);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      path: "/bai-viet/bai-mau",
      title: "Bài mẫu",
      summary: "Trích đoạn",
      contentHtml: "<p>Xin chào <strong>bạn đọc</strong></p>",
      contentText: "Xin chào bạn đọc",
      authorName: "Tác giả mẫu",
      categoryName: "Đời sống",
      tags: ["Matcha"],
    });
    expect(entries[0]?.updatedAt).toEqual(new Date("2026-12-22T03:00:00.000Z"));
    expect(entries[1]?.summary).toBe("Dek dự phòng");
    expect(entries[1]?.contentHtml).toBeUndefined();
  });

  it("buildSiteRssXml/buildSiteJsonFeed dùng tên site, mô tả, feed URL và full content", () => {
    const rss = buildSiteRssXml(SITE, [RECORD]);
    expect(rss).toContain(`<atom:link href="${SITE}/rss.xml" rel="self"`);
    expect(rss).toContain("<content:encoded><![CDATA[<p>Xin chào <strong>bạn đọc</strong></p>]]></content:encoded>");
    expect(rss).toContain(`<link>${SITE}/bai-viet/bai-mau</link>`);

    const json = buildSiteJsonFeed(SITE, [RECORD]);
    expect(json.feed_url).toBe(`${SITE}/feed.json`);
    expect(json.items[0]?.id).toBe(`${SITE}/bai-viet/bai-mau`);
    expect(json.items[0]?.content_html).toBe("<p>Xin chào <strong>bạn đọc</strong></p>");
    expect(json.items[0]?.date_modified).toBe("2026-12-22T10:00:00+07:00");
  });
});

describe("llms.txt — tóm tắt site, trụ cột, bài tiêu biểu (P2-10)", () => {
  it("có tiêu đề, tagline, link feed/sitemap/chính sách tuyệt đối, fallback SITE_SECTIONS khi DB rỗng", () => {
    const text = buildLlmsTxt(`${SITE}/`, { categories: [], posts: [] });
    expect(text).toContain(`# ${SITE_NAME}`);
    expect(text).toContain(`> ${SITE_TAGLINE}`);
    expect(text).toContain(SITE_DESCRIPTION);
    expect(text).toContain(`[RSS 2.0](${SITE}/rss.xml)`);
    expect(text).toContain(`[JSON Feed 1.1](${SITE}/feed.json)`);
    expect(text).toContain(`[Sitemap index](${SITE}/sitemap.xml)`);
    expect(text).toContain(`[News sitemap](${SITE}/sitemaps/news.xml)`);
    expect(text).toContain(`[Giới thiệu](${SITE}/gioi-thieu)`);
    expect(text).toContain(`[Nguyên tắc biên tập](${SITE}/nguyen-tac-bien-tap)`);
    for (const section of SITE_SECTIONS) {
      expect(text).toContain(`[${section.name}](${SITE}/chu-de/${section.slug})`);
    }
    expect(text).not.toContain("## Bài tiêu biểu");
    expect(text.endsWith("\n")).toBe(true);
  });

  it("ưu tiên chuyên mục từ DB, thêm bài tiêu biểu kèm ngày; bỏ bài/slug không hợp lệ", () => {
    const text = buildLlmsTxt(SITE, {
      categories: [
        { slug: "cong-nghe", name: "Công nghệ", description: "Mô tả riêng" },
        { slug: "Bad Slug", name: "Sai", description: null },
      ],
      posts: [
        {
          slug: "bai-tieu-bieu",
          title: "Bài tiêu biểu",
          excerpt: "Tóm tắt hay",
          dek: "Dek",
          categoryName: "Công nghệ",
          publishedAt: "2026-12-22T03:00:00.000Z",
        },
        {
          slug: "bai-khong-ngay",
          title: "Thiếu ngày",
          excerpt: "",
          dek: "Dek",
          categoryName: "Công nghệ",
          publishedAt: null,
        },
      ],
    });
    expect(text).toContain(`- [Công nghệ](${SITE}/chu-de/cong-nghe): Mô tả riêng`);
    expect(text).not.toContain("Sai slug");
    expect(text).not.toContain("Thời cuộc]("); // DB có chuyên mục thì không lặp fallback
    expect(text).toContain("## Bài tiêu biểu");
    expect(text).toContain(
      `- [Bài tiêu biểu](${SITE}/bai-viet/bai-tieu-bieu): Tóm tắt hay — Công nghệ · 22/12/2026`,
    );
    expect(text).not.toContain("bai-khong-ngay");
  });
});

describe("robots policy — production allow + AI crawler rõ ràng, non-production disallow / (P2-10)", () => {
  interface RobotsRuleShape {
    userAgent?: string | string[];
    allow?: string | string[];
    disallow?: string | string[];
  }

  it("non-production: chỉ Disallow /, không trỏ sitemap", () => {
    const config = buildRobotsConfig({ siteUrl: SITE, indexable: false });
    expect(config).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    expect("sitemap" in config).toBe(false);
  });

  it("production: * allow / + disallow khu vực nội bộ; AI search được phép, bot huấn luyện bị chặn", () => {
    const config = buildRobotsConfig({ siteUrl: `${SITE}/`, indexable: true });
    const rules = config.rules as RobotsRuleShape[];
    expect(Array.isArray(rules)).toBe(true);
    expect(rules).toHaveLength(3);

    expect(rules[0]).toMatchObject({ userAgent: "*", allow: "/" });
    expect(rules[0]?.disallow).toEqual([...ROBOTS_DISALLOW_PATHS]);
    for (const path of ["/studio", "/studio/", "/api/", "/tim-kiem", "/dang-nhap", "/dang-ky", "/lab"]) {
      expect(rules[0]?.disallow).toContain(path);
    }

    expect(rules[1]).toMatchObject({
      userAgent: [...AI_SEARCH_CRAWLER_USER_AGENTS],
      allow: "/",
      disallow: [...ROBOTS_DISALLOW_PATHS],
    });
    expect(AI_SEARCH_CRAWLER_USER_AGENTS).toEqual([
      "OAI-SearchBot",
      "PerplexityBot",
      "Claude-SearchBot",
      "Googlebot",
      "Bingbot",
    ]);

    expect(rules[2]).toEqual({
      userAgent: [...AI_TRAINING_CRAWLER_USER_AGENTS],
      disallow: "/",
    });
    expect(AI_TRAINING_CRAWLER_USER_AGENTS).toEqual([
      "GPTBot",
      "Google-Extended",
      "CCBot",
      "Bytespider",
    ]);

    expect(config.sitemap).toBe(`${SITE}/sitemap.xml`);
    expect(config.host).toBe(SITE);
  });
});
