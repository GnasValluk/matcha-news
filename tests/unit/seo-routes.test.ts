import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STATIC_PAGES } from "@/content/pages";
import type { FeedPostRecord } from "@/features/seo/feed-model";

const state = vi.hoisted(() => ({
  siteUrl: "https://matchanews.example",
  siteEnv: "production" as "production" | "staging" | "development",
  sitemapData: {
    posts: [{ slug: "bai-that", lastmod: "2026-12-22T03:00:00.000Z" }],
    categories: [{ slug: "cong-nghe", lastmod: "2026-12-21T03:00:00.000Z" }],
    authors: [{ slug: "bien-tap-vien-mau", lastmod: "2026-12-20T03:00:00.000Z" }],
    news: [{ slug: "tin-nong", title: "Tin nóng", publishedAt: "2026-12-24T03:00:00.000Z" }],
  },
  feedPosts: [
    {
      id: "post-1",
      slug: "bai-that",
      title: "Bài thật",
      dek: "Dek dự phòng",
      excerpt: "Tóm tắt bài thật",
      contentJson: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "Nội dung đầy đủ của bài thật." }],
          },
        ],
      },
      contentText: "Nội dung đầy đủ của bài thật.",
      publishedAt: "2026-12-22T03:00:00.000Z",
      contentUpdatedAt: "2026-12-23T03:00:00.000Z",
      categoryName: "Công nghệ",
      categorySlug: "cong-nghe",
      authorName: "Biên tập viên mẫu",
      tags: ["AI"],
    },
    {
      id: "post-2",
      slug: "bai-cu",
      title: "Bài cũ",
      dek: "Dek bài cũ",
      excerpt: "",
      contentJson: null,
      contentText: "",
      publishedAt: "2026-12-20T03:00:00.000Z",
      contentUpdatedAt: null,
      categoryName: "Đời sống",
      categorySlug: "doi-song",
      authorName: "",
      tags: [],
    },
  ] satisfies FeedPostRecord[],
  llmsData: {
    categories: [{ slug: "cong-nghe", name: "Công nghệ", description: "Mô tả công nghệ" }],
    posts: [
      {
        slug: "bai-that",
        title: "Bài thật",
        excerpt: "Tóm tắt bài thật",
        dek: "Dek",
        categoryName: "Công nghệ",
        publishedAt: "2026-12-22T03:00:00.000Z",
      },
    ],
  },
  cacheTags: [] as Array<[string, unknown]>,
  cachePaths: [] as string[],
}));

vi.mock("@/lib/env", () => ({
  getClientEnv: () => ({
    NEXT_PUBLIC_SITE_URL: state.siteUrl,
    NEXT_PUBLIC_SITE_ENV: state.siteEnv,
  }),
}));

vi.mock("@/features/seo/queries", () => ({
  getSeoSitemapsData: async () => state.sitemapData,
  getSitemapPosts: async () => state.sitemapData.posts,
  getSitemapCategories: async () => state.sitemapData.categories,
  getSitemapAuthors: async () => state.sitemapData.authors,
  getNewsSitemapEntries: async () => state.sitemapData.news,
  getFeedPosts: async () => state.feedPosts,
  getLlmsData: async () => state.llmsData,
}));

vi.mock("next/cache", () => ({
  revalidateTag: (tag: string, profile: unknown) => {
    state.cacheTags.push([tag, profile]);
  },
  revalidatePath: (target: string) => {
    state.cachePaths.push(target);
  },
}));

import { GET as getSitemapIndex, revalidate as sitemapIndexRevalidate } from "@/app/sitemap.xml/route";
import {
  GET as getSitemapChild,
  dynamicParams,
  generateStaticParams,
  revalidate as sitemapChildRevalidate,
} from "@/app/sitemaps/[name]/route";
import { GET as getNewsAlias, revalidate as newsAliasRevalidate } from "@/app/news-sitemap.xml/route";
import { GET as getRss, revalidate as rssRevalidate } from "@/app/rss.xml/route";
import { GET as getFeedJson, revalidate as feedRevalidate } from "@/app/feed.json/route";
import { GET as getLlms, revalidate as llmsRevalidate } from "@/app/llms.txt/route";
import robots from "@/app/robots";
import {
  POST_CHANGE_CACHE_TAGS,
  revalidateAfterPostChange,
} from "@/features/seo/revalidate";

const ORIGINAL_VERCEL_ENV = process.env.VERCEL_ENV;

afterEach(() => {
  state.siteUrl = "https://matchanews.example";
  state.siteEnv = "production";
  state.cacheTags = [];
  state.cachePaths = [];
  if (ORIGINAL_VERCEL_ENV === undefined) delete process.env.VERCEL_ENV;
  else process.env.VERCEL_ENV = ORIGINAL_VERCEL_ENV;
});

function readSource(...segments: string[]): string {
  return readFileSync(path.join(process.cwd(), ...segments), "utf8");
}

async function callChild(name: string): Promise<Response> {
  return getSitemapChild(new Request(`https://matchanews.example/sitemaps/${name}`), {
    params: Promise.resolve({ name }),
  });
}

describe("/sitemap.xml — sitemap index (P2-10)", () => {
  it("ISR 300s, XML content-type, đủ 5 sitemap con với lastmod thật", async () => {
    expect(sitemapIndexRevalidate).toBe(300);
    const response = await getSitemapIndex();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8");
    const xml = await response.text();
    expect(xml).toContain('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml.match(/<sitemap>/g)).toHaveLength(5);
    for (const path of ["pages", "posts", "categories", "authors", "news"]) {
      expect(xml).toContain(`<loc>https://matchanews.example/sitemaps/${path}.xml</loc>`);
    }
    expect(xml).toContain("<lastmod>2026-12-22T10:00:00+07:00</lastmod>");
    expect(xml).toContain("<lastmod>2026-12-21T10:00:00+07:00</lastmod>");
    expect(xml).toContain("<lastmod>2026-12-20T10:00:00+07:00</lastmod>");
    expect(xml).toContain("<lastmod>2026-12-24T10:00:00+07:00</lastmod>");
  });
});

describe("/sitemaps/[name] — 5 sitemap con, allowlist 404 (P2-10)", () => {
  it("chỉ prerender 5 tên cố định, ISR 300s, tên khác không có route", () => {
    expect(sitemapChildRevalidate).toBe(300);
    expect(dynamicParams).toBe(false);
    expect(generateStaticParams()).toEqual([
      { name: "pages.xml" },
      { name: "posts.xml" },
      { name: "categories.xml" },
      { name: "authors.xml" },
      { name: "news.xml" },
    ]);
  });

  it("pages.xml: 2 route lõi + 4 trang tĩnh kèm lastmod, chuẩn hoá siteUrl có dấu / cuối", async () => {
    state.siteUrl = "https://matchanews.example/";
    const response = await callChild("pages.xml");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8");
    const xml = await response.text();
    expect(xml.match(/<url>/g)).toHaveLength(6);
    expect(xml).toContain("<loc>https://matchanews.example/</loc>");
    expect(xml).toContain("<loc>https://matchanews.example/xu-huong</loc>");
    for (const page of STATIC_PAGES) {
      expect(xml).toContain(`<loc>https://matchanews.example${page.path}</loc>`);
    }
    expect(xml).not.toContain("https://matchanews.example//");
  });

  it("posts/categories/authors dùng URL canonical đúng tiền tố", async () => {
    const postsXml = await (await callChild("posts.xml")).text();
    expect(postsXml).toContain("<loc>https://matchanews.example/bai-viet/bai-that</loc>");
    expect(postsXml).toContain("<lastmod>2026-12-22T10:00:00+07:00</lastmod>");

    const categoriesXml = await (await callChild("categories.xml")).text();
    expect(categoriesXml).toContain("<loc>https://matchanews.example/chu-de/cong-nghe</loc>");

    const authorsXml = await (await callChild("authors.xml")).text();
    expect(authorsXml).toContain("<loc>https://matchanews.example/tac-gia/bien-tap-vien-mau</loc>");
  });

  it("news.xml: namespace news + tiêu đề + publication_date; alias /news-sitemap.xml khớp từng byte", async () => {
    const newsResponse = await callChild("news.xml");
    expect(newsResponse.status).toBe(200);
    const newsXml = await newsResponse.text();
    expect(newsXml).toContain('xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"');
    expect(newsXml).toContain("<news:title>Tin nóng</news:title>");
    expect(newsXml).toContain("<news:publication_date>2026-12-24T10:00:00+07:00</news:publication_date>");
    expect(newsXml).toContain("<news:language>vi</news:language>");

    expect(newsAliasRevalidate).toBe(300);
    const aliasResponse = await getNewsAlias();
    expect(aliasResponse.status).toBe(200);
    expect(aliasResponse.headers.get("content-type")).toBe("application/xml; charset=utf-8");
    expect(await aliasResponse.text()).toBe(newsXml);
  });

  it("tên không nằm trong allowlist trả 404 noindex, không rò nội dung", async () => {
    const response = await callChild("secret.xml");
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    const body = await response.text();
    expect(body).toBe("Not Found\n");
    expect(body).not.toContain("secret");
  });
});

describe("/rss.xml & /feed.json — cùng dữ liệu, đúng content-type (P2-10)", () => {
  it("RSS 2.0: 50 bài (mock), canonical link/guid, RFC 822, atom:self, content:encoded từ Tiptap", async () => {
    expect(rssRevalidate).toBe(300);
    const response = await getRss();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/rss+xml; charset=utf-8");
    const xml = await response.text();
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain(
      '<atom:link href="https://matchanews.example/rss.xml" rel="self" type="application/rss+xml" />',
    );
    expect(xml.match(/<item>/g)).toHaveLength(2);
    expect(xml).toContain("<link>https://matchanews.example/bai-viet/bai-that</link>");
    expect(xml).toContain(
      '<guid isPermaLink="true">https://matchanews.example/bai-viet/bai-that</guid>',
    );
    expect(xml).toContain("<pubDate>Tue, 22 Dec 2026 03:00:00 GMT</pubDate>");
    expect(xml).toContain(
      "<content:encoded><![CDATA[<p>Nội dung đầy đủ của bài thật.</p>]]></content:encoded>",
    );
    expect(xml).toContain("<link>https://matchanews.example/bai-viet/bai-cu</link>");
    expect(xml).toContain("<description>Dek bài cũ</description>");
  });

  it("JSON Feed 1.1: parse được, cùng URL với RSS, ngày +07:00, content_html", async () => {
    expect(feedRevalidate).toBe(300);
    const response = await getFeedJson();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/feed+json; charset=utf-8");
    const raw = await response.text();
    expect(raw.endsWith("\n")).toBe(true);
    const feed = JSON.parse(raw) as {
      version: string;
      feed_url: string;
      home_page_url: string;
      items: Array<{ id: string; url: string; content_html?: string; date_published: string }>;
    };
    expect(feed.version).toBe("https://jsonfeed.org/version/1.1");
    expect(feed.feed_url).toBe("https://matchanews.example/feed.json");
    expect(feed.home_page_url).toBe("https://matchanews.example/");
    expect(feed.items.map((item) => item.url)).toEqual([
      "https://matchanews.example/bai-viet/bai-that",
      "https://matchanews.example/bai-viet/bai-cu",
    ]);
    expect(feed.items[0]?.content_html).toBe("<p>Nội dung đầy đủ của bài thật.</p>");
    expect(feed.items[0]?.date_published).toBe("2026-12-22T10:00:00+07:00");
  });
});

describe("/llms.txt — text/plain, ISR 3600s (P2-10)", () => {
  it("trả đúng 1 giờ cache, nội dung tiếng Việt có link tuyệt đối", async () => {
    expect(llmsRevalidate).toBe(3600);
    const response = await getLlms();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    const text = await response.text();
    expect(text).toContain("# Matcha @ News");
    expect(text).toContain("- [Công nghệ](https://matchanews.example/chu-de/cong-nghe): Mô tả công nghệ");
    expect(text).toContain(
      "- [Bài thật](https://matchanews.example/bai-viet/bai-that): Tóm tắt bài thật — Công nghệ · 22/12/2026",
    );
    expect(text).toContain("[RSS 2.0](https://matchanews.example/rss.xml)");
    expect(text.endsWith("\n")).toBe(true);
  });
});

describe("/robots.txt route — nối policy theo môi trường (P2-10)", () => {
  it("production: cho phép nội dung, chặn nội bộ, khai báo AI crawler và trỏ sitemap index", () => {
    const config = robots();
    const rules = config.rules as Array<{
      userAgent?: string | string[];
      allow?: string | string[];
      disallow?: string | string[];
    }>;
    expect(Array.isArray(rules)).toBe(true);
    expect(rules[0]).toMatchObject({ userAgent: "*", allow: "/" });
    expect(rules[0]?.disallow).toContain("/studio");
    expect(rules[0]?.disallow).toContain("/api/");
    expect(rules[0]?.disallow).toContain("/tim-kiem");
    expect(rules[0]?.disallow).toContain("/dang-nhap");
    expect(rules[0]?.disallow).toContain("/dang-ky");
    expect(rules[0]?.disallow).toContain("/lab");
    expect(rules[1]?.userAgent).toContain("OAI-SearchBot");
    expect(rules[1]?.userAgent).toContain("PerplexityBot");
    expect(rules[2]).toMatchObject({ disallow: "/" });
    expect(rules[2]?.userAgent).toContain("GPTBot");
    expect(config.sitemap).toBe("https://matchanews.example/sitemap.xml");
    expect(config.host).toBe("https://matchanews.example");
  });

  it("staging/development: Disallow /, không trỏ sitemap (kể cả URL có dấu / cuối)", () => {
    state.siteEnv = "staging";
    state.siteUrl = "https://matchanews.example/";
    const config = robots();
    expect(config).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    expect("sitemap" in config).toBe(false);

    state.siteEnv = "development";
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });
});

describe("Feed autodiscovery trên mọi trang + revalidate sau publish (P2-10)", () => {
  it("layout gắn link alternate RSS/JSON Feed; audit:a11y kiểm tra mọi trang", () => {
    const layout = readSource("src", "app", "layout.tsx");
    expect(layout).toContain('rel="alternate"');
    expect(layout).toContain('type="application/rss+xml"');
    expect(layout).toContain("${SITE_ORIGIN}/rss.xml");
    expect(layout).toContain('type="application/feed+json"');
    expect(layout).toContain("${SITE_ORIGIN}/feed.json");

    const audit = readSource("scripts", "audit-a11y.mjs");
    expect(audit).toContain('id: "feed-autodiscovery"');
    expect(audit).toContain("application/rss+xml");
    expect(audit).toContain("application/feed+json");
  });

  it("revalidateAfterPostChange gọi đủ tag + path với expire 0 (docs/03 §5.2)", () => {
    expect([...POST_CHANGE_CACHE_TAGS]).toEqual(["posts", "sitemap", "feed", "home", "trending"]);
    const result = revalidateAfterPostChange({ postId: "post-123", slug: "bai-that" });
    const expectedTags = ["posts", "sitemap", "feed", "home", "trending", "post:post-123"];
    expect(result.tags).toEqual(expectedTags);
    expect(result.paths).toEqual(["/bai-viet/bai-that", "/", "/xu-huong"]);
    expect(state.cacheTags).toEqual(expectedTags.map((tag) => [tag, { expire: 0 }]));
    expect(state.cachePaths).toEqual(["/bai-viet/bai-that", "/", "/xu-huong"]);
  });

  it("revalidateAfterPostChange bỏ qua slug/postId không hợp lệ, không chèn path lạ", () => {
    state.cacheTags = [];
    state.cachePaths = [];
    const result = revalidateAfterPostChange({ postId: "  ", slug: "../studio" });
    expect(result.tags).toEqual(["posts", "sitemap", "feed", "home", "trending"]);
    expect(result.paths).toEqual(["/", "/xu-huong"]);
    expect(state.cacheTags.some(([tag]) => tag.startsWith("post:"))).toBe(false);
    expect(state.cachePaths).toEqual(["/", "/xu-huong"]);
  });

  it("source guards: revalidate/ISR đúng số, không Promise.all ở route", () => {
    expect(readSource("src", "app", "sitemap.xml", "route.ts")).toContain("export const revalidate = 300");
    expect(readSource("src", "app", "news-sitemap.xml", "route.ts")).toContain(
      "export const revalidate = 300",
    );
    expect(readSource("src", "app", "rss.xml", "route.ts")).toContain("export const revalidate = 300");
    expect(readSource("src", "app", "feed.json", "route.ts")).toContain("export const revalidate = 300");
    expect(readSource("src", "app", "llms.txt", "route.ts")).toContain("export const revalidate = 3600");
    for (const file of [
      ["src", "app", "sitemap.xml", "route.ts"],
      ["src", "app", "sitemaps", "[name]", "route.ts"],
      ["src", "app", "news-sitemap.xml", "route.ts"],
      ["src", "app", "rss.xml", "route.ts"],
      ["src", "app", "feed.json", "route.ts"],
      ["src", "app", "llms.txt", "route.ts"],
    ]) {
      expect(readSource(...file)).not.toContain("Promise.all");
    }
  });
});
