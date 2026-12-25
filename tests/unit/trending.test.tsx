import { readFileSync } from "node:fs";
import path from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArticleCard } from "@/components/editorial";
import { HomePageView } from "@/features/home/home-page";
import { buildHomePageData } from "@/features/home/model";
import type { HomePostRecord } from "@/features/home/types";
import { ROBOTS_INDEX, ROBOTS_NOINDEX_NOFOLLOW } from "@/features/seo/indexability";
import { buildTrendingJsonLd } from "@/features/seo/trending-jsonld";
import { buildTrendingMetadata } from "@/features/trending/metadata";
import {
  TRENDING_EDITORIAL_PICK_REASON,
  TRENDING_PAGE_DESCRIPTION,
  TRENDING_PAGE_LIMIT,
  TRENDING_PAGE_TITLE,
  buildTrendingPageData,
  createEmptyTrendingPageData,
  selectPrimaryTrendingItems,
  selectTrendingUpdatedAt,
} from "@/features/trending/model";
import {
  DEFAULT_RANKING_LIMIT,
  MIN_ELIGIBLE_POSTS,
  MIN_UNIQUE_VIEWS,
  type TrendingWindow,
} from "@/features/trending/score";
import { TrendingPageView } from "@/features/trending/trending-page";
import type {
  TrendingPageData,
  TrendingPostRecord,
  TrendingSnapshotRow,
} from "@/features/trending/types";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");
const render = (element: ReactElement): string => renderToStaticMarkup(element);

const NOW = "2026-12-22T05:00:00.000Z";
const SITE = "https://matchanews.example/";

function row(
  overrides: Partial<TrendingPostRecord> & Pick<TrendingPostRecord, "id" | "slug">,
): TrendingPostRecord {
  return {
    title: `Tiêu đề ${overrides.id}`,
    dek: `Dek ${overrides.id}`,
    excerpt: `Trích ${overrides.id}`,
    status: "published",
    visibility: "public",
    publishedAt: "2026-12-20T01:00:00.000Z",
    readingMinutes: 4,
    editorialRank: null,
    isTrendEligible: true,
    categorySlug: "doi-song",
    categoryName: "Đời sống",
    authorName: "Ban Biên tập",
    ...overrides,
  };
}

const POSTS: TrendingPostRecord[] = [
  row({
    id: "pick-1",
    slug: "bien-tap-mot",
    title: "Bài biên tập một",
    editorialRank: 1,
    isTrendEligible: false,
    categorySlug: "goc-nhin",
    categoryName: "Góc nhìn",
  }),
  row({
    id: "pick-2",
    slug: "bien-tap-hai",
    title: "Bài biên tập hai",
    editorialRank: 2,
    isTrendEligible: false,
  }),
  row({
    id: "pick-3",
    slug: "bien-tap-ba",
    title: "Bài biên tập ba",
    editorialRank: 3,
    isTrendEligible: false,
  }),
  row({
    id: "pick-4",
    slug: "bien-tap-bon",
    title: "Bài biên tập bốn",
    editorialRank: 4,
    isTrendEligible: false,
  }),
  row({
    id: "pick-5",
    slug: "bien-tap-nam",
    title: "Bài biên tập năm",
    editorialRank: 5,
    isTrendEligible: false,
  }),
  row({
    id: "viral-1",
    slug: "viral-mot",
    title: "Bài viral một",
    editorialRank: 6,
    publishedAt: "2026-12-18T01:00:00.000Z",
  }),
  row({
    id: "viral-2",
    slug: "viral-hai",
    title: "Bài viral hai",
    authorName: null,
    publishedAt: "2026-12-21T10:00:00.000Z",
  }),
  row({
    id: "viral-3",
    slug: "viral-ba",
    title: "Bài viral ba",
    publishedAt: "2026-12-19T01:00:00.000Z",
  }),
  row({
    id: "viral-4",
    slug: "viral-bon",
    title: "Bài viral bốn",
    publishedAt: "2026-12-22T02:00:00.000Z",
  }),
  row({
    id: "low-views",
    slug: "it-view",
    title: "Bài ít lượt đọc",
    publishedAt: "2026-12-21T02:00:00.000Z",
  }),
  row({
    id: "ineligible",
    slug: "khong-du-dieu-kien",
    title: "Bài không đủ điều kiện",
    editorialRank: 7,
    isTrendEligible: false,
    publishedAt: "2026-12-21T03:00:00.000Z",
  }),
  row({
    id: "draft",
    slug: "ban-nhap",
    title: "Bài nháp",
    status: "draft",
    editorialRank: 0,
  }),
  row({
    id: "private",
    slug: "rieng-tu",
    title: "Bài riêng tư",
    visibility: "private",
    editorialRank: 0,
  }),
  row({
    id: "future",
    slug: "hen-gio",
    title: "Bài hẹn giờ",
    publishedAt: "2026-12-25T01:00:00.000Z",
    editorialRank: 0,
  }),
  row({
    id: "bad-date",
    slug: "ngay-loi",
    title: "Bài ngày lỗi",
    publishedAt: "không-phải-ngày",
    editorialRank: 0,
  }),
];

function snap(
  window: TrendingWindow,
  computedAt: string,
  postId: string,
  rank: number,
  views: number,
  score?: number,
): TrendingSnapshotRow {
  return {
    window,
    computedAt,
    postId,
    rank,
    views,
    ...(score !== undefined ? { score } : {}),
  };
}

const T24 = "2026-12-22T04:30:00.000Z";
const T7 = "2026-12-22T04:00:00.000Z";
const T30 = "2026-12-22T04:15:00.000Z";
const PREV24 = "2026-12-22T03:30:00.000Z";
const PREV7 = "2026-12-22T03:00:00.000Z";

const SNAPSHOTS = {
  current: [
    snap("24h", T24, "viral-4", 1, 90, 88.5),
    snap("24h", T24, "viral-2", 2, 150, 80),
    snap("24h", T24, "viral-3", 3, 120, 70),
    snap("24h", T24, "low-views", 4, MIN_UNIQUE_VIEWS - 1, 60),
    snap("24h", T24, "ineligible", 5, 500, 50),
    // Dòng trùng post đã thấy — bị bỏ qua, không nhân đôi thứ hạng.
    snap("24h", T24, "viral-2", 6, 999, 10),
    snap("7d", T7, "viral-1", 1, 400, 90),
    snap("7d", T7, "viral-2", 2, 350, 75),
    snap("7d", T7, "viral-4", 3, 220, 65),
    snap("7d", T7, "viral-3", 4, 100, 55),
    snap("30d", T30, "viral-1", 1, 900, 92),
    snap("30d", T30, "viral-2", 2, 500, 80),
    snap("30d", T30, "viral-3", 3, 300, 70),
  ],
  previous: [
    snap("24h", PREV24, "viral-4", 2, 60),
    snap("24h", PREV24, "viral-2", 1, 100),
    snap("24h", PREV24, "viral-3", 3, 80),
    snap("7d", PREV7, "viral-1", 2, 300),
    snap("7d", PREV7, "viral-2", 1, 320),
    snap("7d", PREV7, "viral-3", 3, 80),
    // Batch cũ có computedAt hỏng — bỏ qua.
    snap("7d", "không-phải-ngày", "viral-4", 1, 999),
  ],
};

const FALLBACK = buildTrendingPageData({ posts: POSTS }, { now: NOW });
const LIVE = buildTrendingPageData({ posts: POSTS, snapshots: SNAPSHOTS }, { now: NOW });
const EMPTY = createEmptyTrendingPageData();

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

function nodeByType(
  graph: { "@graph": Array<Record<string, unknown>> },
  type: string,
): Record<string, unknown> | undefined {
  return graph["@graph"].find((node) => node["@type"] === type);
}

describe("Trending model — fallback biên tập & lọc bài (P2-08)", () => {
  it("chưa có snapshot: cả 3 khung fallback theo editorialRank, không bịa thứ hạng hay editorialPicks", () => {
    expect(TRENDING_PAGE_LIMIT).toBe(DEFAULT_RANKING_LIMIT);
    expect(FALLBACK.hasLiveRanking).toBe(false);
    expect(FALLBACK.dataAvailable).toBe(true);
    expect(FALLBACK.editorialPicks).toEqual([]);
    for (const window of ["24h", "7d", "30d"] as const) {
      const range = FALLBACK.ranges[window];
      expect(range.isFallback).toBe(true);
      expect(range.updatedAt).toBeUndefined();
      expect(range.items.map((item) => item.id)).toEqual([
        "pick-1",
        "pick-2",
        "pick-3",
        "pick-4",
        "pick-5",
        "viral-1",
        "ineligible",
      ]);
      expect(range.items.map((item) => item.rank)).toEqual([1, 2, 3, 4, 5, 6, 7]);
      expect(range.items.every((item) => item.publishedAt.endsWith("Z"))).toBe(true);
    }
    const allIds = Object.values(FALLBACK.ranges).flatMap((range) =>
      range.items.map((item) => item.id),
    );
    for (const excluded of ["draft", "private", "future", "bad-date"]) {
      expect(allIds).not.toContain(excluded);
    }
  });

  it("tôn trọng giới hạn items, map đủ category/author/dek và rỗng an toàn khi không có bài", () => {
    const limited = buildTrendingPageData({ posts: POSTS }, { now: NOW, limit: 3 });
    expect(limited.ranges["7d"].items.map((item) => item.id)).toEqual([
      "pick-1",
      "pick-2",
      "pick-3",
    ]);
    const pick = limited.ranges["7d"].items[0];
    expect(pick).toMatchObject({
      title: "Bài biên tập một",
      excerpt: "Dek pick-1",
      href: "/bai-viet/bien-tap-mot",
      category: { name: "Góc nhìn", href: "/chu-de/goc-nhin" },
      author: "Ban Biên tập",
      readingMinutes: 4,
    });

    const noRanked = buildTrendingPageData(
      { posts: [row({ id: "plain", slug: "khong-ghim" })] },
      { now: NOW },
    );
    expect(noRanked.hasLiveRanking).toBe(false);
    expect(noRanked.ranges["24h"].items).toEqual([]);

    expect(EMPTY.dataAvailable).toBe(false);
    expect(EMPTY.hasLiveRanking).toBe(false);
    expect(EMPTY.editorialPicks).toEqual([]);
    for (const window of ["24h", "7d", "30d"] as const) {
      expect(EMPTY.ranges[window]).toEqual({ isFallback: true, items: [] });
    }
  });

  it("có snapshot: xếp theo rank, loại bài dưới 20 view / không đủ điều kiện, tính delta và nhãn mới", () => {
    expect(MIN_UNIQUE_VIEWS).toBe(20);
    expect(MIN_ELIGIBLE_POSTS).toBe(3);
    expect(LIVE.hasLiveRanking).toBe(true);
    expect(LIVE.dataAvailable).toBe(true);

    const day = LIVE.ranges["24h"];
    expect(day.isFallback).toBe(false);
    expect(day.updatedAt).toBe(T24);
    expect(day.items.map((item) => item.id)).toEqual(["viral-4", "viral-2", "viral-3"]);
    expect(day.items.map((item) => item.rank)).toEqual([1, 2, 3]);
    expect(day.items.map((item) => item.delta)).toEqual([1, -1, undefined]);
    expect(day.items[0]).toMatchObject({
      score: 88.5,
      views: 90,
      href: "/bai-viet/viral-bon",
      category: { name: "Đời sống", href: "/chu-de/doi-song" },
      author: "Ban Biên tập",
    });
    expect(day.items[1]?.author).toBeUndefined();

    const week = LIVE.ranges["7d"];
    expect(week.isFallback).toBe(false);
    expect(week.updatedAt).toBe(T7);
    expect(week.items.map((item) => item.id)).toEqual(["viral-1", "viral-2", "viral-4", "viral-3"]);
    expect(week.items.map((item) => item.delta)).toEqual([1, -1, "new", -1]);

    const month = LIVE.ranges["30d"];
    expect(month.isFallback).toBe(false);
    expect(month.updatedAt).toBe(T30);
    // Không có batch trước 30d: chỉ bài publish trong 48h mới gắn "new", còn lại không delta.
    expect(month.items.map((item) => item.delta)).toEqual([undefined, "new", undefined]);

    expect(LIVE.editorialPicks.map((pick) => pick.id)).toEqual(["pick-1", "pick-2", "pick-3"]);
    expect(LIVE.editorialPicks[0]).toMatchObject({
      title: "Bài biên tập một",
      href: "/bai-viet/bien-tap-mot",
      reason: TRENDING_EDITORIAL_PICK_REASON,
      category: "Góc nhìn",
      categoryHref: "/chu-de/goc-nhin",
    });
    // Bài đang nằm trong bảng thuật toán không lặp lại ở "Biên tập chọn".
    expect(LIVE.editorialPicks.map((pick) => pick.id)).not.toContain("viral-1");

    expect(selectPrimaryTrendingItems(LIVE).map((item) => item.id)).toEqual([
      "viral-4",
      "viral-2",
      "viral-3",
    ]);
    expect(selectTrendingUpdatedAt(LIVE)).toBe(T24);
    expect(selectTrendingUpdatedAt(FALLBACK)).toBeUndefined();
  });

  it("khung dưới 3 bài đạt ngưỡng rơi về fallback biên tập, khung khác vẫn dùng snapshot thật", () => {
    const data = buildTrendingPageData(
      {
        posts: POSTS,
        snapshots: {
          current: [
            snap("24h", T24, "viral-4", 1, 50),
            snap("24h", T24, "viral-2", 2, 40),
            snap("24h", T24, "low-views", 3, MIN_UNIQUE_VIEWS - 1),
            snap("24h", T24, "ineligible", 4, 500),
            snap("7d", T7, "viral-1", 1, 400),
            snap("7d", T7, "viral-2", 2, 350),
            snap("7d", T7, "viral-4", 3, 220),
          ],
        },
      },
      { now: NOW },
    );
    expect(data.hasLiveRanking).toBe(true);
    expect(data.ranges["24h"].isFallback).toBe(true);
    expect(data.ranges["24h"].items.map((item) => item.id)).toEqual([
      "pick-1",
      "pick-2",
      "pick-3",
      "pick-4",
      "pick-5",
      "viral-1",
      "ineligible",
    ]);
    expect(data.ranges["7d"].isFallback).toBe(false);
    expect(data.ranges["7d"].items.map((item) => item.id)).toEqual([
      "viral-1",
      "viral-2",
      "viral-4",
    ]);
    expect(data.ranges["30d"].isFallback).toBe(true);
    // Biên tập chọn vẫn tách riêng vì đã có 1 khung xếp hạng thật.
    expect(data.editorialPicks.length).toBe(3);
    expect(selectPrimaryTrendingItems(data).map((item) => item.id)).toEqual([
      "pick-1",
      "pick-2",
      "pick-3",
      "pick-4",
      "pick-5",
      "viral-1",
      "ineligible",
    ]);
  });
});

describe("Trending metadata — canonical, OG/Twitter, robots theo môi trường (P2-08)", () => {
  it("production index: title/description 140–160 ký tự, canonical self và OG 1200×630", () => {
    const meta = buildTrendingMetadata({ siteUrl: SITE, siteIndexable: true });
    expect(meta.title).toBe(TRENDING_PAGE_TITLE);
    expect(meta.description).toBe(TRENDING_PAGE_DESCRIPTION);
    expect(TRENDING_PAGE_DESCRIPTION.length).toBeGreaterThanOrEqual(140);
    expect(TRENDING_PAGE_DESCRIPTION.length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe("https://matchanews.example/xu-huong");
    expect(meta.robots).toBe(ROBOTS_INDEX);

    const og = meta.openGraph as {
      type?: string;
      locale?: string;
      siteName?: string;
      title?: string;
      url?: string;
      images?: Array<{ url: string; width?: number; height?: number; alt?: string }>;
    };
    expect(og.type).toBe("website");
    expect(og.locale).toBe("vi_VN");
    expect(og.siteName).toBe("Matcha @ News");
    expect(og.title).toBe(TRENDING_PAGE_TITLE);
    expect(og.url).toBe("https://matchanews.example/xu-huong");
    expect(og.images).toEqual([
      {
        url: BRAND_ASSETS.ogLogo,
        width: BRAND_DIMENSIONS.ogLogo.width,
        height: BRAND_DIMENSIONS.ogLogo.height,
        alt: TRENDING_PAGE_TITLE,
      },
    ]);
    expect(BRAND_DIMENSIONS.ogLogo.width).toBe(1200);
    expect(BRAND_DIMENSIONS.ogLogo.height).toBe(630);

    const twitter = meta.twitter as {
      card?: string;
      title?: string;
      images?: Array<{ url: string; alt?: string }>;
    };
    expect(twitter.card).toBe("summary_large_image");
    expect(twitter.title).toBe(TRENDING_PAGE_TITLE);
    expect(twitter.images?.[0]?.url).toBe(BRAND_ASSETS.ogLogo);
  });

  it("non-production hoặc thiếu điều kiện index: noindex, nofollow và chuẩn hoá dấu /", () => {
    const staging = buildTrendingMetadata({
      siteUrl: "https://matchanews.example///",
      siteIndexable: false,
    });
    expect(staging.robots).toBe(ROBOTS_NOINDEX_NOFOLLOW);
    expect(staging.alternates?.canonical).toBe("https://matchanews.example/xu-huong");
  });
});

describe("Trending JSON-LD — CollectionPage + ItemList (P2-08)", () => {
  it("dựng đúng một graph CollectionPage + ItemListOrderDescending + BreadcrumbList, không Article", () => {
    const built = buildTrendingJsonLd({
      siteUrl: SITE,
      data: FALLBACK,
      description: "Mô tả riêng cho trang xu hướng.",
    });
    expect(built).not.toBeNull();
    const graph = built as NonNullable<typeof built>;
    expect(graph["@context"]).toBe("https://schema.org");
    expect(graph["@graph"].map((node) => node["@type"])).toEqual([
      "Organization",
      "WebSite",
      "CollectionPage",
      "ItemList",
      "BreadcrumbList",
    ]);
    expect(nodeByType(graph, "Organization")?.["@id"]).toBe("https://matchanews.example/#organization");
    expect(nodeByType(graph, "WebSite")?.["@id"]).toBe("https://matchanews.example/#website");
    const serialized = JSON.stringify(graph);
    expect(serialized).not.toMatch(/"@type":"(?:News)?Article"|"BlogPosting"/i);

    const page = nodeByType(graph, "CollectionPage");
    expect(page).toMatchObject({
      "@id": "https://matchanews.example/xu-huong#collection",
      url: "https://matchanews.example/xu-huong",
      name: TRENDING_PAGE_TITLE,
      description: "Mô tả riêng cho trang xu hướng.",
      inLanguage: "vi-VN",
      mainEntity: { "@id": "https://matchanews.example/xu-huong#itemlist" },
    });

    const list = nodeByType(graph, "ItemList");
    expect(list?.numberOfItems).toBe(7);
    expect(list?.itemListOrder).toBe("https://schema.org/ItemListOrderDescending");
    const items = list?.itemListElement as Array<{
      "@type": string;
      position: number;
      url: string;
      name: string;
    }>;
    expect(items.map((item) => item.position)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(items[0]).toEqual({
      "@type": "ListItem",
      position: 1,
      url: "https://matchanews.example/bai-viet/bien-tap-mot",
      name: "Bài biên tập một",
    });
    expect(items.every((item) => item.url.startsWith("https://matchanews.example/"))).toBe(true);

    const breadcrumb = nodeByType(graph, "BreadcrumbList");
    const crumbs = breadcrumb?.itemListElement as Array<{
      position: number;
      name: string;
      item?: string;
    }>;
    expect(crumbs).toEqual([
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: "https://matchanews.example/" },
      { "@type": "ListItem", position: 2, name: "Xu hướng" },
    ]);
  });

  it("trả null khi chưa có bài hoặc chỉ có dữ liệu rỗng", () => {
    expect(buildTrendingJsonLd({ siteUrl: SITE, data: EMPTY })).toBeNull();
    expect(
      buildTrendingJsonLd({
        siteUrl: SITE,
        data: {
          ...EMPTY,
          dataAvailable: true,
          editorialPicks: [
            {
              id: "pick-1",
              title: "Bài biên tập",
              href: "/bai-viet/bien-tap",
              reason: "Do biên tập chọn",
              category: "Góc nhìn",
              categoryHref: "/chu-de/goc-nhin",
            },
          ],
        },
      }),
    ).toBeNull();
  });
});

describe("TrendingPageView — SSR, 3 tab, tiêu chí & empty state Matchi (P2-08)", () => {
  const fallbackMarkup = render(<TrendingPageView data={FALLBACK} siteUrl={SITE} today={NOW} />);
  const liveMarkup = render(<TrendingPageView data={LIVE} siteUrl={SITE} today={NOW} />);
  const emptyMarkup = render(<TrendingPageView data={EMPTY} siteUrl={SITE} today={NOW} />);

  it("fallback: h1 duy nhất, breadcrumb, 3 tab, thông báo biên tập minh bạch và khối tiêu chí", () => {
    expect(fallbackMarkup.match(/<main\b/g)).toHaveLength(1);
    expect(fallbackMarkup).toContain('id="main-content"');
    expect(fallbackMarkup.match(/<h1\b/g)).toHaveLength(1);
    expect(fallbackMarkup).toContain("Đang được nhắc nhiều");
    expect(fallbackMarkup).toContain('aria-label="Đường dẫn"');
    expect(fallbackMarkup).toContain('aria-current="page"');
    expect(fallbackMarkup).toContain('role="tablist"');
    expect(fallbackMarkup).toContain('aria-label="Khung thời gian xếp hạng"');
    expect(fallbackMarkup).toContain("24 giờ");
    expect(fallbackMarkup).toContain("7 ngày");
    expect(fallbackMarkup).toContain("30 ngày");
    expect(fallbackMarkup).toContain('data-variant="rank"');
    expect(fallbackMarkup).toContain("Bài biên tập một");
    expect(fallbackMarkup).toContain('role="note"');
    expect(fallbackMarkup).toContain("Biên tập chọn:");
    expect(fallbackMarkup).toContain("chưa đủ tín hiệu ẩn danh");
    expect(fallbackMarkup).toContain("Bảng xếp hạng tự động sẽ hoạt động khi có đủ dữ liệu đọc");
    expect(fallbackMarkup).not.toContain('aria-label="Biên tập chọn"');

    expect(fallbackMarkup).toContain("Bảng này được tính thế nào?");
    expect(fallbackMarkup).toContain("Dựa trên lượt đọc duy nhất, tỷ lệ đọc trọn vẹn");
    expect(fallbackMarkup).toContain("Chúng tôi không bán vị trí");
    expect(fallbackMarkup).toContain("Biên tập chọn");
    expect(fallbackMarkup).toContain("lg:sticky");
    expect(fallbackMarkup).toContain("lg:col-span-8");
    expect(fallbackMarkup).toContain("lg:col-span-4");

    expect(fallbackMarkup).toContain('id="ban-tin"');
    expect(fallbackMarkup).toContain('type="email"');
    expect(fallbackMarkup).toContain("Một lá thư ủ chậm mỗi tuần");
    expect(fallbackMarkup).toContain("<footer");
    expect(fallbackMarkup).toContain('href="/xu-huong"');
  });

  it("fallback: xuất đúng 1 JSON-LD CollectionPage + ItemList khớp thứ hạng, không Article", () => {
    expect(fallbackMarkup.match(/application\/ld\+json/g)).toHaveLength(1);
    const data = jsonLdFrom(fallbackMarkup);
    const types = data["@graph"].map((node) => node["@type"]);
    expect(types).toEqual([
      "Organization",
      "WebSite",
      "CollectionPage",
      "ItemList",
      "BreadcrumbList",
    ]);
    expect(JSON.stringify(data)).not.toMatch(/"@type":"(?:News)?Article"|"BlogPosting"/i);
    const list = nodeByType(data, "ItemList");
    expect(list?.numberOfItems).toBe(7);
    const items = list?.itemListElement as Array<{ position: number; name: string; url: string }>;
    expect(items[0]).toMatchObject({
      position: 1,
      name: "Bài biên tập một",
      url: "https://matchanews.example/bai-viet/bien-tap-mot",
    });
  });

  it("live: hiển thị thời điểm cập nhật, delta và tách riêng Biên tập chọn", () => {
    expect(liveMarkup).toContain("Cập nhật lúc");
    expect(liveMarkup).toContain("22/12/2026 · 11:30");
    expect(liveMarkup).toContain("Tăng 1 bậc");
    expect(liveMarkup).toContain("Giảm 1 bậc");
    expect(liveMarkup).toContain('aria-label="Biên tập chọn"');
    expect(liveMarkup).toContain("Tòa soạn ghim riêng");
    expect(liveMarkup).toContain("không trộn vào thứ hạng tính tự động");
    expect(liveMarkup).toContain("Bài biên tập một");
    expect(liveMarkup).toContain("“Do biên tập chọn”");
    expect(liveMarkup).toContain('data-variant="note"');
    expect(liveMarkup).not.toContain("chưa đủ tín hiệu ẩn danh");
    expect(liveMarkup).not.toContain('role="note"');
    const data = jsonLdFrom(liveMarkup);
    const list = nodeByType(data, "ItemList");
    const items = list?.itemListElement as Array<{ position: number; name: string; url: string }>;
    expect(items[0]).toMatchObject({
      position: 1,
      name: "Bài viral bốn",
      url: "https://matchanews.example/bai-viet/viral-bon",
    });
    expect(items.some((item) => item.name === "Bài biên tập một")).toBe(false);
  });

  it("empty: empty state có Matchi, không JSON-LD, vẫn đủ tab + giải thích + bản tin", () => {
    expect(emptyMarkup).toContain("Chưa đủ dữ liệu để xếp hạng");
    expect(emptyMarkup).toContain("matchi-scene-search-empty.svg");
    expect(emptyMarkup).toContain("Dữ liệu xu hướng đang được tải lại");
    expect(emptyMarkup).not.toContain("application/ld+json");
    expect(emptyMarkup).not.toContain('role="note"');
    expect(emptyMarkup).toContain('role="tablist"');
    expect(emptyMarkup).toContain("Bảng này được tính thế nào?");
    expect(emptyMarkup).toContain('id="ban-tin"');
    expect(emptyMarkup.match(/<h1\b/g)).toHaveLength(1);
  });
});

describe("Home trending rail — dùng snapshot P4 khi có, mặc định fallback biên tập (P2-08)", () => {
  const homeRow = (
    overrides: Partial<HomePostRecord> & Pick<HomePostRecord, "id" | "slug">,
  ): HomePostRecord => ({
    title: `Bài ${overrides.id}`,
    dek: `Dek ${overrides.id}`,
    excerpt: `Trích ${overrides.id}`,
    status: "published",
    visibility: "public",
    publishedAt: "2026-12-20T01:00:00.000Z",
    readingMinutes: 3,
    isFeatured: false,
    featuredRank: null,
    editorialRank: null,
    isTrendEligible: true,
    categorySlug: "doi-song",
    categoryName: "Đời sống",
    authorName: "Ban Biên tập",
    coverUrl: null,
    coverAlt: null,
    coverCredit: null,
    ...overrides,
  });

  const homePosts: HomePostRecord[] = [
    homeRow({
      id: "h1",
      slug: "bai-mot",
      title: "Bài một tuần",
      publishedAt: "2026-12-18T01:00:00.000Z",
    }),
    homeRow({
      id: "h2",
      slug: "bai-hai",
      title: "Bài hai mới",
      publishedAt: "2026-12-21T10:00:00.000Z",
    }),
    homeRow({
      id: "h3",
      slug: "bai-ba",
      title: "Bài ba giữ hạng",
      publishedAt: "2026-12-19T01:00:00.000Z",
    }),
    homeRow({
      id: "h4",
      slug: "bai-bon",
      title: "Bài bốn không xuất hiện",
      publishedAt: "2026-12-17T01:00:00.000Z",
    }),
    homeRow({
      id: "h5",
      slug: "bai-nam",
      title: "Bài năm không xuất hiện",
      publishedAt: "2026-12-16T01:00:00.000Z",
    }),
    homeRow({
      id: "h-draft",
      slug: "bai-nhap",
      status: "draft",
      publishedAt: "2026-12-22T01:00:00.000Z",
    }),
  ];

  const homeSnapshots = {
    current: [
      snap("24h", T24, "h2", 1, 60),
      snap("24h", T24, "h3", 2, 50),
      snap("24h", T24, "h1", 3, 40),
      snap("24h", T24, "h-draft", 4, 999),
      snap("7d", T7, "h1", 1, 300),
      snap("7d", T7, "h2", 2, 250),
      snap("7d", T7, "h3", 3, 200),
      snap("30d", T30, "h1", 1, 500),
      snap("30d", T30, "h2", 2, 400),
      snap("30d", T30, "h3", 3, 300),
    ],
    previous: [snap("7d", PREV7, "h1", 2, 280), snap("7d", PREV7, "h3", 3, 190)],
  };

  it("rail ưu tiên snapshot thật cho cả 3 khung, gắn delta và giữ nguyên 3 tab", () => {
    const data = buildHomePageData(
      { posts: homePosts, categories: [], categoryCounts: {}, trendingSnapshots: homeSnapshots },
      { now: NOW },
    );
    expect(data.trending.isFallback).toBe(false);
    expect(data.trending.updatedAt).toBe(T7);
    expect(data.trending.ranges["7d"].map((post) => post.id)).toEqual(["h1", "h2", "h3"]);
    expect(data.trending.ranges["7d"].map((post) => post.delta)).toEqual([1, "new", undefined]);
    expect(data.trending.ranges["24h"].map((post) => post.id)).toEqual(["h2", "h3", "h1"]);

    const markup = render(<HomePageView data={data} siteUrl={SITE} />);
    expect(markup).toContain("Khung 7 ngày · top 3");
    expect(markup).not.toContain("chưa đủ tín hiệu ẩn danh");
    expect(markup).toContain("Cập nhật lúc");
    expect(markup).toContain("22/12/2026 · 11:00");
    expect(markup).toContain("Tăng 1 bậc");
    expect(markup).toContain("Mới");
    expect(markup).toContain('role="tablist"');
  });

  it("không có snapshot: vẫn fallback biên tập top 5 như cũ", () => {
    const data = buildHomePageData(
      { posts: homePosts, categories: [], categoryCounts: {} },
      { now: NOW },
    );
    expect(data.trending.isFallback).toBe(true);
    expect(data.trending.updatedAt).toBeUndefined();
    expect(data.trending.ranges["7d"]).toEqual([]);
  });

  it("RankCard hiển thị nhãn Mới và delta ngoài ngữ cảnh trang", () => {
    const markup = render(
      <ArticleCard
        variant="rank"
        rank={1}
        rankDelta="new"
        title="Bài mới lên hạng"
        href="/bai-viet/bai-moi"
      />,
    );
    expect(markup).toContain("Mới");
  });
});

describe("Trending — hợp đồng nguồn, route & guardrails token (P2-08)", () => {
  const pageSource = read("src", "app", "xu-huong", "page.tsx");
  const trendingFiles = [
    "src/features/trending/types.ts",
    "src/features/trending/model.ts",
    "src/features/trending/queries.ts",
    "src/features/trending/metadata.ts",
    "src/features/trending/snapshot-source.ts",
    "src/features/trending/trending-page.tsx",
    "src/features/seo/trending-jsonld.ts",
  ].map((file) => ({ file, source: read(...file.split("/")) }));

  it("route /xu-huong dùng ISR 600s, loader tag trending/posts và không phải client component", () => {
    expect(pageSource).toContain("export const revalidate = 600");
    expect(pageSource).toContain("getTrendingPageData");
    expect(pageSource).toContain("buildTrendingMetadata");
    expect(pageSource).not.toContain('"use client"');
    for (const { file, source } of trendingFiles) {
      expect(source, file).not.toContain('"use client"');
      expect(source, file).not.toContain("dangerouslySetInnerHTML");
      expect(source, file).not.toMatch(/<script|<style/i);
      expect(source, file).not.toContain("new Date(");
    }

    const queries = read("src", "features", "trending", "queries.ts");
    expect(queries).toContain('TRENDING_CACHE_TAGS = ["trending", "posts"]');
    expect(queries).toContain("TRENDING_REVALIDATE_SECONDS = 600");
    expect(queries).toContain("unstable_cache");
    expect(queries).toContain('eq(posts.status, "published")');
    expect(queries).toContain('eq(posts.visibility, "public")');
    expect(queries).toContain("publishedAt} <= now()");
    expect(queries).toContain("createEmptyTrendingPageData");
    expect(queries).not.toContain("noindex");

    const source = read("src", "features", "trending", "snapshot-source.ts");
    expect(source).toContain("EMPTY_TRENDING_SNAPSHOTS");
    expect(source).toContain("loadTrendingSnapshots");

    const audit = read("scripts", "audit-a11y.mjs");
    expect(audit).toContain('path.join(root, ".next", "server", "app", "xu-huong.html")');
    expect(audit).toContain("trending-tabs");
    expect(audit).toContain("trending-jsonld");
  });

  it("chỉ dùng token — không hex/rgb/hsl, không palette thô, không bo góc khổng lồ", () => {
    const forbidden = [/#[0-9a-f]{3,8}\b/i, /\brgba?\(/i, /\bhsla?\(/i];
    for (const { file, source } of trendingFiles) {
      for (const pattern of forbidden) {
        expect(source, `${file} matches ${pattern}`).not.toMatch(pattern);
      }
      expect(source, file).not.toMatch(
        /\b(?:bg|text|border)-(?:white|black|slate|gray|zinc|neutral|stone|red|green|blue|amber|yellow)-\d{2,3}\b/,
      );
      expect(source, file).not.toMatch(/\brounded-(?:2xl|3xl)\b/);
      expect(source, file).not.toMatch(/from ["']radix-ui["']/);
    }
  });

  it("buildTrendingPageData không mutate input (cùng input cho kết quả tất định)", () => {
    const snapshot = JSON.stringify(POSTS);
    const first: TrendingPageData = buildTrendingPageData(
      { posts: POSTS, snapshots: SNAPSHOTS },
      { now: NOW },
    );
    const second = buildTrendingPageData({ posts: POSTS, snapshots: SNAPSHOTS }, { now: NOW });
    expect(second).toEqual(first);
    expect(JSON.stringify(POSTS)).toBe(snapshot);
  });
});
