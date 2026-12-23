import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArticleCard } from "@/components/editorial";
import {
  HOME_LATEST_LIMIT,
  HOME_PICKS_LIMIT,
  HOME_TRENDING_LIMIT,
  buildHomePageData,
  createEmptyHomeData,
} from "@/features/home/model";
import { HomePageView } from "@/features/home/home-page";
import type { HomeCategoryRecord, HomePageData, HomePostRecord } from "@/features/home/types";
import { buildHomeJsonLd } from "@/features/seo/home-jsonld";
import { ILLUSTRATION_SPOTS } from "@/lib/illustrations";
import { SITE_SECTIONS } from "@/lib/site";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");
const render = (element: ReactElement): string => renderToStaticMarkup(element);

const NOW = "2026-12-22T05:00:00.000Z";

function row(
  overrides: Partial<HomePostRecord> & Pick<HomePostRecord, "id" | "slug">,
): HomePostRecord {
  return {
    title: `Tiêu đề ${overrides.id}`,
    dek: `Dek ${overrides.id}`,
    excerpt: `Trích ${overrides.id}`,
    status: "published",
    visibility: "public",
    publishedAt: "2026-12-15T01:00:00.000Z",
    readingMinutes: 5,
    isFeatured: false,
    featuredRank: null,
    editorialRank: null,
    categorySlug: "doi-song",
    categoryName: "Đời sống",
    authorName: "Ban Biên tập",
    coverUrl: "/illustrations/covers/cover-matcha-cup.svg",
    coverAlt: "Chén matcha bốc hơi trên khay giấy",
    coverCredit: "Matcha @ News · ảnh mẫu",
    ...overrides,
  };
}

const CATEGORIES: HomeCategoryRecord[] = [
  { id: "c1", slug: "doi-song", name: "Đời sống", description: "Mô tả Đời sống từ DB." },
  { id: "c2", slug: "cong-nghe", name: "Công nghệ", description: null },
];

const POSTS: HomePostRecord[] = [
  row({
    id: "hero",
    slug: "hero-featured",
    title: "Bài nổi bật chính",
    publishedAt: "2026-12-19T01:00:00.000Z",
    isFeatured: true,
    featuredRank: 1,
    editorialRank: 3,
  }),
  row({
    id: "featured-2",
    slug: "featured-hai",
    title: "Bài nổi bật hạng hai",
    publishedAt: "2026-12-18T01:00:00.000Z",
    isFeatured: true,
    featuredRank: 2,
  }),
  row({
    id: "pick-1",
    slug: "pick-mot",
    title: "Bài Matcha chọn một",
    publishedAt: "2026-12-20T01:00:00.000Z",
    editorialRank: 1,
    categorySlug: "cong-nghe",
    categoryName: "Công nghệ",
  }),
  row({
    id: "pick-2",
    slug: "pick-hai",
    title: "Bài Matcha chọn hai",
    publishedAt: "2026-12-17T01:00:00.000Z",
    editorialRank: 2,
  }),
  row({
    id: "pick-3",
    slug: "pick-ba",
    title: "Bài xu hướng ba",
    publishedAt: "2026-12-16T01:00:00.000Z",
    editorialRank: 4,
  }),
  row({
    id: "pick-4",
    slug: "pick-bon",
    title: "Bài xu hướng bốn",
    publishedAt: "2026-12-14T01:00:00.000Z",
    editorialRank: 5,
  }),
  row({
    id: "pick-5",
    slug: "pick-nam",
    title: "Bài xu hướng năm",
    publishedAt: "2026-12-13T01:00:00.000Z",
    editorialRank: 6,
  }),
  row({
    id: "plain-new",
    slug: "bai-moi-nhat",
    title: "Bài mới nhất không ghim",
    publishedAt: "2026-12-21T01:00:00.000Z",
  }),
  row({
    id: "draft",
    slug: "ban-nhap",
    title: "Bài nháp không được lên trang chủ",
    status: "draft",
    publishedAt: "2026-12-21T02:00:00.000Z",
  }),
  row({
    id: "private",
    slug: "bai-rieng-tu",
    title: "Bài riêng tư",
    visibility: "private",
    publishedAt: "2026-12-21T03:00:00.000Z",
  }),
  row({
    id: "future",
    slug: "bai-hen-gio",
    title: "Bài hẹn giờ tương lai",
    publishedAt: "2026-12-25T01:00:00.000Z",
    editorialRank: 0,
  }),
  row({
    id: "bad-date",
    slug: "ngay-khong-hop-le",
    title: "Bài có ngày không hợp lệ",
    publishedAt: "không-phải-ngày",
    editorialRank: 0,
    isFeatured: true,
    featuredRank: 0,
  }),
];

const DATA = buildHomePageData(
  { posts: POSTS, categories: CATEGORIES, categoryCounts: { "doi-song": 12, "cong-nghe": 3 } },
  { now: NOW },
);

const EMPTY = createEmptyHomeData();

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

describe("Home page data selection — model thuần (P2-04)", () => {
  it("chọn hero theo featuredRank, fallback bài mới nhất khi không có featured", () => {
    expect(DATA.hero?.id).toBe("hero");
    expect(DATA.hero?.href).toBe("/bai-viet/hero-featured");
    expect(DATA.hero?.category).toEqual({ name: "Đời sống", href: "/chu-de/doi-song" });
    expect(DATA.hero?.image).toEqual({
      src: "/illustrations/covers/cover-matcha-cup.svg",
      alt: "Chén matcha bốc hơi trên khay giấy",
      credit: "Matcha @ News · ảnh mẫu",
    });

    const noFeatured = buildHomePageData(
      {
        posts: POSTS.filter((post) => !post.isFeatured),
        categories: CATEGORIES,
        categoryCounts: {},
      },
      { now: NOW },
    );
    expect(noFeatured.hero?.id).toBe("plain-new");
  });

  it("loại bài nháp, riêng tư và hẹn giờ tương lai khỏi mọi danh sách", () => {
    const allIds = [
      DATA.hero?.id,
      ...DATA.editorialPicks.map((post) => post.id),
      ...DATA.latest.map((post) => post.id),
      ...DATA.trending.ranges["7d"].map((post) => post.id),
    ];
    expect(allIds).not.toContain("draft");
    expect(allIds).not.toContain("private");
    expect(allIds).not.toContain("future");
    expect(allIds).not.toContain("bad-date");
  });

  it("tách Matcha chọn (tối đa 2 note, bỏ hero), Bài mới (tối đa 4, không trùng) và trending fallback top 5", () => {
    expect(DATA.editorialPicks).toHaveLength(HOME_PICKS_LIMIT);
    expect(DATA.editorialPicks.map((post) => post.id)).toEqual(["pick-1", "pick-2"]);

    expect(DATA.latest).toHaveLength(HOME_LATEST_LIMIT);
    expect(DATA.latest.map((post) => post.id)).toEqual([
      "plain-new",
      "featured-2",
      "pick-3",
      "pick-4",
    ]);

    expect(DATA.trending.isFallback).toBe(true);
    for (const range of ["24h", "7d", "30d"] as const) {
      expect(DATA.trending.ranges[range]).toHaveLength(HOME_TRENDING_LIMIT);
    }
    expect(DATA.trending.ranges["7d"].map((post) => post.id)).toEqual([
      "pick-1",
      "pick-2",
      "hero",
      "pick-3",
      "pick-4",
    ]);
    expect(DATA.trending.ranges["7d"].every((post) => post.publishedAt.endsWith("Z"))).toBe(true);
  });

  it("ghép 5 chủ đề with DB name/description/count và fallback SITE_SECTIONS", () => {
    expect(DATA.topics).toHaveLength(5);
    expect(DATA.topics.map((topic) => topic.slug)).toEqual(SITE_SECTIONS.map((s) => s.slug));
    const doiSong = DATA.topics.find((topic) => topic.slug === "doi-song");
    expect(doiSong).toMatchObject({
      name: "Đời sống",
      description: "Mô tả Đời sống từ DB.",
      href: "/chu-de/doi-song",
      postCount: 12,
    });
    const congNghe = DATA.topics.find((topic) => topic.slug === "cong-nghe");
    expect(congNghe?.postCount).toBe(3);
    expect(congNghe?.description).toBe(
      SITE_SECTIONS.find((section) => section.slug === "cong-nghe")?.description,
    );
    const thoiCuoc = DATA.topics.find((topic) => topic.slug === "thoi-cuoc");
    expect(thoiCuoc?.postCount).toBe(0);
    for (const topic of DATA.topics) {
      const spot = ILLUSTRATION_SPOTS.find((item) => item.slug === topic.slug);
      expect(topic.spot).toEqual({ src: spot?.src, alt: spot?.alt });
    }
  });

  it("trả dữ liệu rỗng an toàn khi không có bài/DB (không ném lỗi)", () => {
    expect(EMPTY.hero).toBeNull();
    expect(EMPTY.editorialPicks).toEqual([]);
    expect(EMPTY.latest).toEqual([]);
    expect(EMPTY.dataAvailable).toBe(false);
    expect(EMPTY.trending.isFallback).toBe(true);
    expect(EMPTY.trending.ranges["7d"]).toEqual([]);
    expect(EMPTY.topics).toHaveLength(5);
    expect(EMPTY.topics.every((topic) => topic.postCount === 0)).toBe(true);

    const noPosts = buildHomePageData(
      { posts: [], categories: [], categoryCounts: {} },
      { now: NOW },
    );
    expect(noPosts.hero).toBeNull();
    expect(noPosts.latest).toEqual([]);
    expect(noPosts.dataAvailable).toBe(true);
  });
});

describe("Home page view — SSR & art direction (P2-04)", () => {
  const markup = render(<HomePageView data={DATA} siteUrl="https://matchanews.example/" />);

  it("dựng masthead, main, footer, một h1 sr-only và các section theo thứ tự trang chủ", () => {
    expect(markup).toContain('id="main-content"');
    expect(markup).toContain("masthead sticky top-0");
    expect(markup).toContain("<footer");
    expect(markup.match(/<h1\b/g)).toHaveLength(1);
    expect(markup).toContain('class="sr-only"');
    expect(markup).toContain("Matcha @ News — Tin tức ủ chậm. Góc nhìn chín kỹ.");
    expect(markup).toContain('aria-label="Bài nổi bật"');
    expect(markup).toContain('id="dang-duoc-nhac-nhieu"');
    expect(markup).toContain('id="bai-moi"');
    expect(markup).toContain('id="chu-de"');
    expect(markup).toContain('id="matcha-chon"');
    expect(markup).toContain('id="ban-tin"');
    expect(markup).toContain("Một lá thư ủ chậm mỗi tuần");
    expect(markup).toContain("Made with matcha &amp; care");
  });

  it("dùng feature stacked có ảnh hero priority (LCP), tối đa 1 feature và 2 note", () => {
    expect(markup.match(/data-variant="feature"/g)).toHaveLength(1);
    expect(markup).toContain('data-layout="stacked"');
    expect(markup).toContain("feature-stacked");
    expect(markup).toContain("feature-title");
    expect(markup).toContain("feature-media");
    expect(markup).toContain("Bài nổi bật chính");
    expect(markup.match(/data-variant="note"/g)?.length).toBeLessThanOrEqual(2);
    expect(markup).toContain("Matcha chọn · ghi chú biên tập");
    expect(markup).toContain("— Matchi ghi");
    // Ảnh hero tải sớm, không lazy; ảnh bìa là SVG tự tạo nên giữ src gốc.
    const featuredImage =
      /<img[^>]+alt="Chén matcha bốc hơi trên khay giấy"[^>]*>/.exec(markup)?.[0] ?? "";
    expect(featuredImage).toContain("cover-matcha-cup.svg");
    expect(featuredImage).toMatch(/fetchpriority="high"/i);
    expect(markup).toContain('rel="preload"');
    expect(markup).toContain('as="image"');
    expect(featuredImage).not.toContain('loading="lazy"');
    // Cột 5 có Matchi hero-peek + trending top 3.
    expect(markup).toContain("matchi-scene-hero-peek.svg");
    expect(markup).toContain("Matchi nhìn qua mép một tờ báo lớn");
    expect(markup).toContain("Đang được nhắc nhiều");
    expect(markup.match(/data-variant="rank"/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it("hiển thị trending fallback minh bạch, tab 7 ngày mặc định, bài mới và 5 chủ đề", () => {
    expect(markup).toContain("Biên tập chọn:");
    expect(markup).toContain("chưa đủ tín hiệu ẩn danh");
    expect(markup).toContain('role="tablist"');
    expect(markup).toContain("7 ngày");
    expect(markup).toContain("24 giờ");
    expect(markup).toContain("30 ngày");
    expect(markup).toContain(DATA.trending.ranges["7d"][0]?.title ?? "");
    expect(markup).toContain("Bài mới nhất không ghim");
    expect(markup.match(/data-variant="sheet"/g)).toHaveLength(4);
    expect(markup).toContain("Năm trụ cột");
    for (const section of SITE_SECTIONS) {
      expect(markup).toContain(section.name);
      expect(markup).toContain(section.href);
    }
    expect(markup).toContain("spot-doi-song.svg");
    expect(markup).toContain("12 bài");
    expect(markup).toContain("Đang ủ bài");
  });

  it("dựng JSON-LD CollectionPage + ItemList + Organization + WebSite, không đánh dấu Article", () => {
    const data = jsonLdFrom(markup);
    expect(data["@context"]).toBe("https://schema.org");
    const types = data["@graph"].map((node) => node["@type"]);
    expect(types).toContain("Organization");
    expect(types).toContain("WebSite");
    expect(JSON.stringify(types)).toContain("CollectionPage");
    expect(JSON.stringify(types)).toContain("WebPage");
    expect(types).toContain("ItemList");
    expect(JSON.stringify(data)).not.toMatch(/"@type":"(?:News)?Article"|"BlogPosting"/);

    const website = data["@graph"].find((node) => node["@type"] === "WebSite");
    const action = website?.potentialAction as {
      "@type": string;
      target: { urlTemplate: string };
    };
    expect(action["@type"]).toBe("SearchAction");
    expect(action.target.urlTemplate).toBe(
      "https://matchanews.example/tim-kiem?q={search_term_string}",
    );

    const organization = data["@graph"].find((node) => node["@type"] === "Organization");
    expect(organization?.["@id"]).toBe("https://matchanews.example/#organization");
    const logo = organization?.logo as { url: string; width: number; height: number };
    expect(logo.url).toBe("https://matchanews.example/brand/social-avatar-512.png");
    expect(logo.width).toBe(512);

    const itemList = data["@graph"].find((node) => node["@type"] === "ItemList");
    const items = itemList?.itemListElement as Array<{
      position: number;
      url: string;
      name: string;
    }>;
    expect(itemList?.numberOfItems).toBe(5);
    expect(items[0]).toEqual({
      "@type": "ListItem",
      position: 1,
      url: "https://matchanews.example/bai-viet/hero-featured",
      name: "Bài nổi bật chính",
    });
    expect(items.every((item) => item.url.startsWith("https://matchanews.example/"))).toBe(true);
    expect(new Set(items.map((item) => item.url)).size).toBe(items.length);
  });

  it("dựng empty state thân thiện, vẫn có chủ đề + bản tin + JSON-LD không node rỗng", () => {
    const emptyMarkup = render(<HomePageView data={EMPTY} siteUrl="https://matchanews.example" />);
    expect(emptyMarkup).toContain("Matchi đang ủ những bài đầu tiên");
    expect(emptyMarkup).toContain("matchi-scene-hero-peek.svg");
    expect(emptyMarkup).not.toContain('data-variant="feature"');
    expect(emptyMarkup).not.toContain('data-variant="note"');
    expect(emptyMarkup).toContain("Năm trụ cột");
    expect(emptyMarkup).toContain("Một lá thư ủ chậm mỗi tuần");
    expect(emptyMarkup).toContain("Chưa đủ dữ liệu để xếp hạng");
    const data = jsonLdFrom(emptyMarkup);
    expect(data["@graph"].map((node) => node["@type"])).toEqual([
      "Organization",
      "WebSite",
      ["WebPage", "CollectionPage"],
    ]);
    expect(JSON.stringify(data)).not.toContain("mainEntity");
    expect(JSON.stringify(data)).not.toContain("ItemList");
  });

  it("ArticleCard featureLayout=stacked vẫn giữ tape, heading và ảnh priority", () => {
    const stacked = render(
      <ArticleCard
        variant="feature"
        featureLayout="stacked"
        priority
        title="Bài hero stacked"
        href="/bai-viet/hero"
        excerpt="Dek hero"
        category={{ name: "Đời sống", href: "/chu-de/doi-song" }}
        image={{
          src: "/illustrations/covers/cover-matcha-cup.svg",
          alt: "Chén matcha",
        }}
      />,
    );
    expect(stacked).toContain('data-layout="stacked"');
    expect(stacked).toContain("feature-stacked");
    expect(stacked).toContain("washi-tape");
    expect(stacked).toContain("<h2");
    expect(stacked).toMatch(/fetchpriority="high"/i);
    expect(stacked).toContain('rel="preload"');
  });
});

describe("Home JSON-LD builder — hợp đồng thuần (P2-04)", () => {
  it("chuẩn hoá siteUrl có dấu / cuối, bỏ ItemList khi không có bài, bỏ item rỗng", () => {
    const built = buildHomeJsonLd({
      siteUrl: "https://matchanews.example///",
      featured: [
        { title: "Bài một", href: "/bai-viet/mot" },
        { title: "   ", href: "/bai-viet/rong" },
        { title: "Bài ngoài", href: "https://khac.example/bai" },
      ],
    });
    const list = built["@graph"].find((node) => node["@type"] === "ItemList");
    expect(list?.numberOfItems).toBe(2);
    const items = list?.itemListElement as Array<{ position: number; url: string }>;
    expect(items[0]?.url).toBe("https://matchanews.example/bai-viet/mot");
    expect(items[1]?.url).toBe("https://khac.example/bai");
    expect(JSON.stringify(built)).not.toContain("matchanews.example///");

    const noList = buildHomeJsonLd({ siteUrl: "https://matchanews.example", featured: [] });
    expect(noList["@graph"].some((node) => node["@type"] === "ItemList")).toBe(false);
    expect(JSON.stringify(noList)).not.toContain("mainEntity");
  });
});

describe("Home page — token, accessibility & contract guards (P2-04)", () => {
  const homeDir = path.join(root, "src", "features", "home");
  const homeFiles = readdirSync(homeDir).filter((file) => /\.(ts|tsx)$/.test(file));
  const homeSources = homeFiles.map((file) => ({
    file,
    source: read("src", "features", "home", file),
  }));
  const pageSource = read("src", "app", "page.tsx");
  const homeCss = read("src", "styles", "editorial.css");

  it("chỉ dùng token — không hex/rgb/hsl, không palette thô, không bo góc khổng lồ", () => {
    const forbidden = [/#[0-9a-f]{3,8}\b/i, /\brgba?\(/i, /\bhsla?\(/i];
    for (const { file, source } of homeSources) {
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
    const jsonLdSource = read("src", "features", "seo", "home-jsonld.ts");
    for (const pattern of forbidden) {
      expect(jsonLdSource).not.toMatch(pattern);
    }
    expect(homeCss).toContain(".feature-stacked");
    expect(homeCss).toMatch(/@media \(min-width: 1024px\)[\s\S]*\.feature-stacked/);
  });

  it("giữ view là server component, chỉ lá tương tác có use client", () => {
    const view = homeSources.find((entry) => entry.file === "home-page.tsx");
    expect(view?.source.startsWith('"use client";')).toBe(false);
    expect(view?.source).not.toContain('"use client"');
    expect(read("src", "features", "home", "queries.ts")).not.toContain('"use client"');
  });

  it("route / dùng ISR 300s, metadata thương hiệu + tagline, canonical và loader có tag cache", () => {
    expect(pageSource).toContain("export const revalidate = 300");
    expect(pageSource).toContain('alternates: { canonical: "/" }');
    expect(pageSource).toContain("SITE_NAME");
    expect(pageSource).toContain("SITE_TAGLINE");
    expect(pageSource).toContain("getHomePageData");

    const queries = read("src", "features", "home", "queries.ts");
    expect(queries).toContain('HOME_CACHE_TAGS = ["home", "posts", "trending"]');
    expect(queries).toContain("HOME_REVALIDATE_SECONDS = 300");
    expect(queries).toContain("unstable_cache");
    expect(queries).toContain('eq(posts.status, "published")');
    expect(queries).toContain('eq(posts.visibility, "public")');
    expect(queries).toContain("publishedAt} <= now()");
    expect(queries).not.toContain("noindex");
    expect(queries).toContain("createEmptyHomeData");

    const view = read("src", "features", "home", "home-page.tsx");
    expect(view).toContain('variant="feature"');
    expect(view).toContain('featureLayout="stacked"');
    expect(view).toContain("priority");
    expect(view).toContain("NewsletterForm");
  });

  it("HomePageView nhận dữ liệu tuỳ ý không làm rò rỉ markup ngoài ý muốn", () => {
    const injected: HomePageData = {
      ...DATA,
      hero: DATA.hero ? { ...DATA.hero, title: "</script><script>alert(1)</script>" } : null,
    };
    const safe = render(<HomePageView data={injected} siteUrl="https://matchanews.example" />);
    const scripts = safe.match(/<script/g) ?? [];
    // JSON-LD không bị đóng thẻ script; React cũng escape tiêu đề trong HTML.
    expect(scripts.length).toBeLessThanOrEqual(1);
    expect(safe).not.toContain("</script><script>alert(1)</script>");
  });
});
