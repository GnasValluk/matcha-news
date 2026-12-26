import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ArticleCard,
  Breadcrumb,
  DEFAULT_SEARCH_TRENDING,
  DEFAULT_TRENDING_NOTE,
  Footer,
  Masthead,
  NewsletterForm,
  SearchDialog,
  SectionHeading,
  Toc,
  TrendingList,
  buildBreadcrumbJsonLd,
  resolveAbsoluteUrl,
  serializeJsonLd,
  type TrendingRange,
} from "@/components/editorial";
import { JsonLd } from "@/components/seo/json-ld";
import { MASCOT_SCENES } from "@/lib/mascot";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");
const editorialDir = path.join(root, "src", "components", "editorial");
const editorialFiles = readdirSync(editorialDir).filter((file) => /\.(ts|tsx)$/.test(file));
const editorialSources = editorialFiles.map((file) => ({
  file,
  source: read("src", "components", "editorial", file),
}));
const editorialCss = read("src", "styles", "editorial.css");
const globalsCss = read("src", "app", "globals.css");
const showcaseSource = read("src", "app", "lab", "_components", "editorial-showcase.tsx");
const interactiveSource = read("src", "app", "lab", "_components", "editorial-interactive.tsx");
const labSource = read("src", "app", "lab", "page.tsx");

const render = (element: ReactElement): string => renderToStaticMarkup(element);

const ISO = "2026-12-22T03:11:40Z";
const COVER = {
  src: "/mascot/matchi-character-sheet.svg",
  alt: "Tờ đặc tả linh vật Matchi",
  credit: "Matcha @ News · ảnh mẫu",
};

describe("Editorial components — render & ngữ nghĩa (P1-07)", () => {
  it("renders SectionHeading with eyebrow, id, brush stroke, description and link", () => {
    const markup = render(
      <SectionHeading
        eyebrow="Xu hướng"
        title="Đang được nhắc nhiều"
        description="Tổng hợp từ lượt đọc ẩn danh."
        href="/xu-huong"
        linkLabel="Xem tất cả xu hướng"
        id="trending-heading"
      />,
    );
    expect(markup).toContain("<h2");
    expect(markup).toContain('id="trending-heading"');
    expect(markup).toContain("Xu hướng");
    expect(markup).toContain("Đang được nhắc nhiều");
    expect(markup).toContain("section-brush");
    expect(markup).toContain("Tổng hợp từ lượt đọc ẩn danh.");
    expect(markup).toContain('href="/xu-huong"');
    expect(markup).toContain("Xem tất cả xu hướng");
    expect(markup).not.toContain("Mới nhất");

    const heading3 = render(<SectionHeading title="Không link" headingLevel="h3" />);
    expect(heading3).toContain("<h3");
    expect(heading3).not.toContain("<a");
  });

  it("renders ArticleCard variant sheet with image, credit, time element and hover lift", () => {
    const markup = render(
      <ArticleCard
        variant="sheet"
        title="Bài mẫu · Một chén trà"
        href="/bai-viet/mau"
        excerpt="Đoạn trích mẫu cho thẻ Sheet."
        category={{ name: "Đời sống", href: "/chu-de/doi-song" }}
        stamp="Matcha chọn"
        author="Ban Biên tập"
        publishedAt={ISO}
        readingMinutes={5}
        image={COVER}
      />,
    );
    expect(markup).toContain('data-variant="sheet"');
    expect(markup).toContain("editorial-card--lift");
    expect(markup).toContain("bg-sheet");
    expect(markup).toContain('href="/bai-viet/mau"');
    expect(markup).toContain('href="/chu-de/doi-song"');
    expect(markup).toContain("Matcha chọn");
    expect(markup).toContain("stamp-ink--rect");
    expect(markup).toContain("Đời sống");
    expect(markup).toContain('alt="Tờ đặc tả linh vật Matchi"');
    expect(markup).toContain("Matcha @ News · ảnh mẫu");
    expect(markup).toContain("<time");
    expect(markup).toContain('dateTime="2026-12-22T10:11:40+07:00"');
    expect(markup).toContain("22/12/2026");
    expect(markup).toContain("5 phút đọc");
    expect(markup).toContain("Ban Biên tập");
    expect(markup).toContain("Đoạn trích mẫu cho thẻ Sheet.");
    expect(markup).not.toContain('data-variant="note"');
  });

  it("renders ArticleCard feature with 7/5 layout, tape, display title and safe fallback image", () => {
    const markup = render(
      <ArticleCard
        variant="feature"
        title="Bài mẫu hero"
        href="/bai-viet/hero"
        excerpt="Đoạn mở đầu cho hero."
        category={{ name: "Góc nhìn" }}
        stamp="Mới"
        author="Ban Biên tập"
        publishedAt={ISO}
        readingMinutes={7}
        image={COVER}
      />,
    );
    expect(markup).toContain('data-variant="feature"');
    expect(markup).toContain("lg:grid-cols-12");
    expect(markup).toContain("lg:col-span-7");
    expect(markup).toContain("lg:col-span-5");
    expect(markup).toContain("washi-tape");
    expect(markup).toContain("text-display-lg");
    expect(markup).toContain("line-clamp-3");
    expect(markup).toContain("<h2");

    const withoutImage = render(
      <ArticleCard variant="sheet" title="Không ảnh" href="/bai-viet/khong-anh" />,
    );
    expect(withoutImage).toContain("mark.svg");
    expect(withoutImage).toContain('alt=""');
    expect(withoutImage).not.toContain("<time");
  });

  it("renders ArticleCard clipping in compact horizontal rows with optional image and category link", () => {
    const withImage = render(
      <ArticleCard
        variant="clipping"
        title="Bài mẫu clipping"
        href="/bai-viet/clipping"
        category={{ name: "Công nghệ", href: "/chu-de/cong-nghe" }}
        author="Ban Biên tập"
        publishedAt={ISO}
        image={COVER}
      />,
    );
    expect(withImage).toContain('data-variant="clipping"');
    expect(withImage).toContain("w-24");
    expect(withImage).toContain("sm:w-28");
    expect(withImage).toContain("aspect-square");
    expect(withImage).toContain("Công nghệ");
    expect(withImage).not.toContain("Matcha @ News · ảnh mẫu");
    expect(withImage).toContain("<h3");

    const minimal = render(
      <ArticleCard
        variant="clipping"
        title="Clipping không ảnh"
        href="/bai-viet/clipping-2"
        category={{ name: "Đời sống" }}
      />,
    );
    expect(minimal).not.toContain("<img");
    expect(minimal).not.toContain("Đời sống</a>");
    expect(minimal).toContain("Đời sống");
  });

  it("renders ArticleCard note on kinako surface with editorial reason, quote and Matchi signature", () => {
    const markup = render(
      <ArticleCard
        variant="note"
        title="Bài mẫu Matcha chọn"
        href="/bai-viet/note"
        editorialReason="Luận cứ rõ và dẫn nguồn đầy đủ."
        author="Ban Biên tập"
        publishedAt={ISO}
        readingMinutes={6}
      />,
    );
    expect(markup).toContain('data-variant="note"');
    expect(markup).toContain("bg-[var(--color-note-surface)]");
    expect(markup).toContain("text-[var(--color-on-note)]");
    expect(markup).toContain("text-[var(--color-on-note-muted)]");
    expect(markup).toContain("Matcha chọn · ghi chú biên tập");
    expect(markup).toContain("<blockquote");
    expect(markup).toContain("“Luận cứ rõ và dẫn nguồn đầy đủ.”");
    expect(markup).toContain("— Matchi ghi");
    expect(markup).toContain("22/12/2026");
  });

  it("renders ArticleCard rank with number, delta labels and screen-reader rank prefix", () => {
    const up = render(
      <ArticleCard
        variant="rank"
        rank={1}
        rankDelta={2}
        title="Bài mẫu hạng 1"
        href="/bai-viet/rank-1"
        category={{ name: "Góc nhìn", href: "/chu-de/goc-nhin" }}
      />,
    );
    expect(up).toContain('data-variant="rank"');
    expect(up).toContain("tabular-nums");
    expect(up).toContain("+2");
    expect(up).toContain("Tăng 2 bậc");
    expect(up).toContain("Hạng 1:");
    expect(up).toContain("-rotate-90");

    const fresh = render(
      <ArticleCard variant="rank" rank={2} rankDelta="new" title="Bài mới" href="/bai-viet/new" />,
    );
    expect(fresh).toContain(">Mới<");
    expect(fresh).not.toContain("Tăng");

    const down = render(
      <ArticleCard variant="rank" rank={3} rankDelta={-1} title="Bài giảm" href="/bai-viet/down" />,
    );
    expect(down).toContain("-1");
    expect(down).toContain("Giảm 1 bậc");
    expect(down).toContain("rotate-90");

    const neutral = render(
      <ArticleCard
        variant="rank"
        rank={4}
        rankDelta={0}
        title="Bài đứng yên"
        href="/bai-viet/same"
      />,
    );
    expect(neutral).not.toContain("Tăng");
    expect(neutral).not.toContain("Giảm");
    expect(neutral).not.toContain("bậc");
  });

  it("renders Footer on inverse surface with light-ink wordmark, 3 link groups and sleeping Matchi", () => {
    const markup = render(<Footer year={2026} />);
    expect(markup).toContain("<footer");
    expect(markup).toContain("on-inverse");
    expect(markup).toContain("footer-rule");
    expect(markup).toContain("bg-[var(--color-inverse-surface)]");
    expect(markup).toContain("text-[var(--color-on-inverse)]");
    expect(markup).toContain("footer-torn");
    expect(markup).toContain("torn-edge");
    // Nền footer tối ở cả 2 theme → luôn dùng bản mực sáng, không còn swap dark:.
    expect(markup).toContain("wordmark-horizontal-dark.svg");
    expect(markup).not.toContain("wordmark-horizontal-light.svg");
    expect(markup).toContain("Khám phá");
    expect(markup).toContain("Chuyên mục");
    expect(markup).toContain("Về tòa soạn");
    expect(markup).toContain("Nguyên tắc biên tập");
    expect(markup).toContain("© 2026 Matcha @ News · Made with matcha &amp; care");
    expect(markup).toContain("ủ chậm — đọc kỹ — nghĩ sâu");
    const sleep = MASCOT_SCENES.find((scene) => scene.id === "sleep-footer");
    expect(sleep).toBeDefined();
    expect(markup).toContain(`alt="${sleep?.alt}"`);
    expect(markup).toContain("matchi-scene-sleep-footer.svg");
    expect(markup).not.toContain("<script");

    const noMascot = render(<Footer year={2026} showMascot={false} groups={[]} />);
    expect(noMascot).not.toContain("matchi-scene-sleep-footer.svg");
    expect(noMascot).not.toContain("Khám phá");
  });

  it("renders Masthead: sticky, date/issue, active nav, theme toggle, search trigger and mobile Sheet", () => {
    const markup = render(
      <Masthead date={ISO} issueLabel="Số 12 · 2026" activeHref="/xu-huong" searchHotkey={false} />,
    );
    expect(markup).toContain("<header");
    expect(markup).toContain("masthead sticky top-0");
    expect(markup).toContain("masthead-top");
    expect(markup).toContain("masthead-main");
    expect(markup).toContain("masthead-wordmark");
    expect(markup).toContain('dateTime="2026-12-22T10:11:40+07:00"');
    expect(markup).toContain("Thứ Ba, 22 tháng 12, 2026");
    expect(markup).toContain("Số 12 · 2026");
    expect(markup).toContain("Quán đêm");
    expect(markup).toContain('aria-pressed="false"');
    expect(markup).toContain('aria-label="Mở tìm kiếm"');
    expect(markup).toContain('aria-label="Mở menu"');
    expect(markup).toContain('aria-label="Điều hướng chính (rút gọn)"');
    expect(markup).toContain("md:flex lg:hidden");
    expect(markup).toContain("md:hidden");
    expect(markup).toContain('aria-haspopup="dialog"');
    expect(markup).toContain("Trang chủ");
    expect(markup).toContain("Xu hướng");
    expect(markup).toContain("Chủ đề");
    expect(markup).toContain("Bản tin");
    expect(markup).toContain("Giới thiệu");
    expect(markup).toContain('href="/xu-huong"');
    expect(markup).toContain('aria-current="page"');
    expect(markup).toContain("wordmark-horizontal-light.svg");
    expect(markup).toContain("wordmark-horizontal-dark.svg");
    expect(markup).not.toContain('aria-hidden="false"');
  });

  it("renders Breadcrumb with current page, links and safe BreadcrumbList JSON-LD", () => {
    const items = [
      { label: "Trang chủ", href: "/" },
      { label: "Công nghệ", href: "/chu-de/cong-nghe" },
      { label: "Bài viết mẫu" },
    ];
    const markup = render(<Breadcrumb items={items} siteUrl="https://matchanews.example/" />);
    expect(markup).toContain('aria-label="Đường dẫn"');
    expect(markup).toContain("<ol");
    expect(markup).toContain('href="/"');
    expect(markup).toContain('href="/chu-de/cong-nghe"');
    expect(markup).toContain('aria-current="page"');
    expect(markup).toContain("Bài viết mẫu");
    expect(markup).toContain('type="application/ld+json"');

    const jsonMatch = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(markup);
    expect(jsonMatch?.[1]).toBeTruthy();
    const data = JSON.parse(jsonMatch?.[1] ?? "{}") as {
      "@type": string;
      itemListElement: Array<{ position: number; name: string; item?: string }>;
    };
    expect(data["@type"]).toBe("BreadcrumbList");
    expect(data.itemListElement).toHaveLength(3);
    expect(data.itemListElement[0]).toEqual({
      "@type": "ListItem",
      position: 1,
      name: "Trang chủ",
      item: "https://matchanews.example/",
    });
    expect(data.itemListElement[2]).toEqual({
      "@type": "ListItem",
      position: 3,
      name: "Bài viết mẫu",
    });

    const single = render(
      <Breadcrumb
        items={[{ label: "Trang chủ", href: "/" }]}
        siteUrl="https://matchanews.example"
      />,
    );
    expect(single).not.toContain("application/ld+json");

    expect(render(<Breadcrumb items={[]} siteUrl="https://matchanews.example" />)).toBe("");
    expect(resolveAbsoluteUrl("/bai-viet", "https://matchanews.example/")).toBe(
      "https://matchanews.example/bai-viet",
    );
    expect(resolveAbsoluteUrl("https://khac.example/a", "https://matchanews.example")).toBe(
      "https://khac.example/a",
    );
    const built = buildBreadcrumbJsonLd(items, "https://matchanews.example");
    expect(built["@context"]).toBe("https://schema.org");
  });

  it("escapes JSON-LD safely so content cannot close the script tag", () => {
    const payload = { name: "</script><script>alert(1)</script>", sep: "\u2028\u2029" };
    const serialized = serializeJsonLd(payload);
    expect(serialized).not.toContain("</script");
    expect(serialized).toContain("\\u003c/script");
    expect(serialized).toContain("\\u2028");
    expect(serialized).toContain("\\u2029");
    expect(JSON.parse(serialized)).toEqual(payload);
    const markup = render(<JsonLd data={payload} />);
    expect(markup).not.toContain("</script><script>");
  });

  it("renders TrendingList with 24h/7d/30d tabs, criteria note, update time and separate editorial picks", () => {
    const ranges: Record<
      TrendingRange,
      Array<{ title: string; href: string; delta?: number | "new" }>
    > = {
      "24h": [
        { title: "Bài mẫu 1", href: "/bai-viet/1", delta: 2 },
        { title: "Bài mẫu 2", href: "/bai-viet/2", delta: "new" },
      ],
      "7d": [{ title: "Bài tuần", href: "/bai-viet/tuan" }],
      "30d": [],
    };
    const markup = render(
      <TrendingList
        ranges={ranges}
        updatedAt={ISO}
        editorialPicks={[
          {
            title: "Bài mẫu biên tập chọn",
            href: "/bai-viet/chon",
            reason: "Đáng đọc kỹ.",
            category: "Góc nhìn",
            categoryHref: "/chu-de/goc-nhin",
          },
        ]}
      />,
    );
    expect(markup).toContain('role="tablist"');
    expect(markup).toContain('aria-label="Khung thời gian xếp hạng"');
    expect(markup).toContain("24 giờ");
    expect(markup).toContain("7 ngày");
    expect(markup).toContain("30 ngày");
    expect(markup).toContain('aria-selected="true"');
    expect(markup).toContain("Bài mẫu 1");
    expect(markup).toContain("Bài mẫu 2");
    expect(markup).toContain('data-variant="rank"');
    expect(markup).toContain(DEFAULT_TRENDING_NOTE);
    expect(markup).toContain("Cập nhật lúc");
    expect(markup).toContain('dateTime="2026-12-22T10:11:40+07:00"');
    expect(markup).toContain("22/12/2026 · 10:11");
    expect(markup).toContain('aria-label="Biên tập chọn"');
    expect(markup).toContain("không trộn vào thứ hạng tính tự động");
    expect(markup).toContain("Bài mẫu biên tập chọn");
    expect(markup).toContain('data-variant="note"');
    expect(markup).toContain("“Đáng đọc kỹ.”");
    // Chỉ tab mặc định được render nội dung; 7d/30d không render sẵn.
    expect(markup).not.toContain("Bài tuần");

    const empty = render(<TrendingList ranges={{ "24h": [], "7d": [], "30d": [] }} />);
    expect(empty).toContain("Chưa đủ dữ liệu để xếp hạng");
    expect(empty).toContain("matchi-scene-search-empty.svg");
  });

  it("renders Toc as mobile details + desktop sticky nav with active first entry", () => {
    const entries = [
      { id: "phan-1", text: "Phần một", level: 2 },
      { id: "phan-2", text: "Phần hai", level: 3 },
    ];
    const markup = render(<Toc entries={entries} />);
    expect(markup).toContain("<details");
    expect(markup).toContain("<summary");
    expect(markup).toContain('aria-label="Mục lục"');
    expect(markup).toContain('href="#phan-1"');
    expect(markup).toContain('href="#phan-2"');
    expect(markup).toContain('aria-current="location"');
    expect(markup).toContain("toc-link--sub");
    expect(markup).toContain("sticky top-28 hidden lg:block");
    expect(markup).toContain("lg:hidden");
    expect(render(<Toc entries={[]} />)).toBe("");
  });

  it("renders NewsletterForm with labels, honeypot, consent checkbox and double opt-in copy", () => {
    const markup = render(<NewsletterForm headingLevel="h3" />);
    expect(markup).toContain("<section");
    expect(markup).toContain("<h3");
    expect(markup).toContain("Bản tin · Thư từ quán");
    expect(markup).toContain("Một lá thư ủ chậm mỗi tuần");
    expect(markup).toContain("<form");
    expect(markup).toContain("Email");
    expect(markup).toContain('type="email"');
    expect(markup).toContain('name="email"');
    expect(markup).toMatch(/autocomplete="email"/i);
    expect(markup).toContain('role="checkbox"');
    expect(markup).toContain("Tôi đồng ý nhận bản tin");
    expect(markup).toContain('name="website"');
    expect(markup).toContain('tabindex="-1"');
    expect(markup).toContain('type="submit"');
    expect(markup).toContain("Nhận thư matcha");
    expect(markup).toContain("Double opt-in");
    expect(markup).toContain("washi-tape");
    expect(markup).not.toContain('role="status"');
  });

  it("renders SearchDialog trigger shell and exposes search defaults", () => {
    const markup = render(
      <SearchDialog
        hotkey={false}
        trigger={<button type="button">Mở tìm kiếm</button>}
        trending={DEFAULT_SEARCH_TRENDING}
      />,
    );
    expect(markup).toContain('aria-haspopup="dialog"');
    expect(markup).toContain('data-state="closed"');
    expect(markup).toContain("Mở tìm kiếm");
    expect(markup).not.toContain('role="combobox"');
    expect(DEFAULT_SEARCH_TRENDING.length).toBe(5);
    expect(DEFAULT_SEARCH_TRENDING[0]?.href).toBe("/chu-de/thoi-cuoc");
  });
});

describe("Editorial components — token, accessibility & guardrails (P1-07)", () => {
  it("ships every required editorial module and exports it through the barrel", () => {
    const index = read("src", "components", "editorial", "index.ts");
    for (const name of [
      "Masthead",
      "Footer",
      "ArticleCard",
      "TrendingList",
      "SectionHeading",
      "Breadcrumb",
      "Toc",
      "NewsletterForm",
      "SearchDialog",
    ]) {
      expect(index, name).toContain(name);
    }
    const files = new Set(editorialFiles);
    for (const expected of [
      "masthead.tsx",
      "footer.tsx",
      "article-card.tsx",
      "trending-list.tsx",
      "section-heading.tsx",
      "breadcrumb.tsx",
      "toc.tsx",
      "newsletter-form.tsx",
      "search-dialog.tsx",
      "index.ts",
    ]) {
      expect(files.has(expected), expected).toBe(true);
    }
    expect(read("src", "components", "seo", "json-ld.tsx")).toContain("serializeJsonLd");
  });

  it("uses only semantic tokens — no hex, rgb/hsl literals, raw palette or huge radii", () => {
    const forbidden = [/#[0-9a-f]{3,8}\b/i, /\brgba?\(/i, /\bhsla?\(/i, /https?:\/\//i];
    for (const { file, source } of editorialSources) {
      const cleaned = source
        .replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, "")
        .replace(/https:\/\/schema\.org/g, "")
        .replace(/https:\/\/matchanews\.example/g, "");
      for (const pattern of forbidden) {
        expect(cleaned, `${file} matches ${pattern}`).not.toMatch(pattern);
      }
      expect(source, file).not.toMatch(
        /\b(?:bg|text|border)-(?:white|black|slate|gray|zinc|neutral|stone|red|green|blue|amber|yellow)-\d{2,3}\b/,
      );
      expect(source, file).not.toMatch(/\brounded-(?:2xl|3xl)\b/);
      expect(source, file).not.toMatch(/from ["']radix-ui["']/);
      expect(source, file).not.toContain("new Date(");
      if (file !== "breadcrumb.tsx")
        expect(source, file).not.toMatch(/dangerouslySetInnerHTML|<script|<style/i);
    }
    expect(editorialCss).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(editorialCss).not.toMatch(/\brgba?\(/i);
    expect(editorialCss).not.toMatch(/\bhsla?\(/i);
    expect(editorialCss.replace(/https?:\/\/www\.w3\.org\/2000\/svg/g, "")).not.toMatch(
      /https?:\/\//i,
    );
    expect(editorialCss).toContain(".masthead-sheet");
    expect(editorialCss).toContain(".toc-link");
    expect(editorialCss).toContain(".footer-torn");
    expect(editorialCss).toContain(".on-inverse :focus-visible");
    expect(editorialCss).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    expect(editorialCss).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.editorial-card--lift[\s\S]*transition: none !important/,
    );
    expect(globalsCss).toContain('@import "../styles/editorial.css";');
    expect(globalsCss.match(/@import "\.\.\/styles\/editorial\.css";/g)).toHaveLength(1);
    expect(globalsCss.indexOf("../styles/ui.css")).toBeLessThan(
      globalsCss.indexOf("../styles/editorial.css"),
    );
    const tokensCss = read("src", "styles", "tokens.css");
    for (const token of [
      "--color-note-surface",
      "--color-on-note",
      "--color-on-note-muted",
      "--color-on-inverse-muted",
      "--color-on-inverse-accent",
      "--color-focus-on-inverse",
    ]) {
      expect(tokensCss, token).toContain(token);
    }
  });

  it("marks only interactive modules as client components and keeps static ones server-friendly", () => {
    for (const file of [
      "masthead.tsx",
      "mobile-menu.tsx",
      "search-dialog.tsx",
      "newsletter-form.tsx",
      "toc.tsx",
    ]) {
      const source = editorialSources.find((entry) => entry.file === file)?.source ?? "";
      expect(source.startsWith('"use client";'), file).toBe(true);
    }
    for (const file of [
      "article-card.tsx",
      "footer.tsx",
      "section-heading.tsx",
      "breadcrumb.tsx",
      "trending-list.tsx",
    ]) {
      const source = editorialSources.find((entry) => entry.file === file)?.source ?? "";
      expect(source.startsWith('"use client";'), file).toBe(false);
    }
  });

  it("covers the required interaction contracts in source (hotkey, focus return, IO, opt-in, API)", () => {
    const search = read("src", "components", "editorial", "search-dialog.tsx");
    expect(search).toContain("event.metaKey || event.ctrlKey");
    expect(search).toContain('event.key.toLowerCase() === "k"');
    expect(search).toContain("savedFocus");
    expect(search).toContain("onCloseAutoFocus");
    expect(search).toContain("onOpenAutoFocus");
    expect(search).toContain('role="combobox"');
    expect(search).toContain("aria-activedescendant");
    expect(search).toContain('role="listbox"');
    expect(search).toContain("Đang được tìm");
    expect(search).toContain("ArrowDown");
    expect(search).toContain("ArrowUp");
    expect(search).toContain("action={searchAction}");
    expect(search).toContain('searchAction = "/tim-kiem"');
    expect(search).toContain('scene="search-empty"');
    // Enter trong ô nhập: chọn gợi ý đang active, còn lại để form GET /tim-kiem.
    expect(search).toContain('event.key === "Enter"');
    expect(search).toContain("event.nativeEvent.isComposing");
    expect(search).not.toContain("onSubmit=");
    expect(search).toContain('aria-label="Tìm kiếm trên Matcha @ News"');
    expect(search).toContain("target.isConnected");
    const searchInput = /<input[\s\S]*?\/>/.exec(search)?.[0] ?? "";
    expect(searchInput).not.toContain("focus:outline-none");
    expect(searchInput).toContain('aria-label="Từ khoá tìm kiếm"');

    const newsletter = read("src", "components", "editorial", "newsletter-form.tsx");
    expect(newsletter).toContain('fetch("/api/newsletter"');
    expect(newsletter).toContain("Double opt-in");
    expect(newsletter).toContain("MASCOT_ASSETS.sceneLetterNewsletter");
    expect(newsletter).toContain('role="status"');
    expect(newsletter).toContain('role="alert"');
    expect(newsletter).toContain("response.status === 429");
    expect(newsletter).toContain("emailError");
    expect(newsletter).toContain("consentError");
    // Tiêu đề màn thành công theo headingLevel, không hard-code <h3>.
    expect(newsletter).not.toContain("<h3");
    expect(newsletter).toContain("${uid}-success-title");

    const toc = read("src", "components", "editorial", "toc.tsx");
    expect(toc).toContain("IntersectionObserver");
    expect(toc).toContain('aria-current={activeId === entry.id ? "location" : undefined}');
    expect(toc).toContain("<details");

    const masthead = read("src", "components", "editorial", "masthead.tsx");
    expect(masthead).toContain('window.addEventListener("scroll"');
    expect(masthead).toContain("setCompact(window.scrollY > 48)");
    expect(masthead).toContain("THEME_STORAGE_KEY");
    // Menu di động + hộp tìm kiếm đều nạp lười để Radix Dialog ra khỏi JS ban đầu.
    expect(masthead).toContain("MobileMenu");
    expect(masthead).toContain('import("./mobile-menu")');
    expect(masthead).toContain('aria-haspopup="dialog"');
    expect(masthead).toContain("menuMounted");
    expect(masthead).toContain("SearchDialog");
    expect(masthead).toContain('import("./search-dialog")');
    expect(masthead).not.toContain('from "@/components/ui/sheet"');
    // Mobile <768px mở Sheet; tablet hiện nav 4 mục; nút tìm kiếm luôn hiện.
    expect(masthead).toContain("flex items-center gap-1 md:hidden");
    expect(masthead).toContain("md:flex lg:hidden");
    expect(masthead).toContain("nav.slice(0, 4)");
    expect(masthead).toContain("new MutationObserver");
    expect(masthead).not.toContain('className="lg:hidden"');
    expect(masthead).not.toContain("masthead-sections-title");

    const mobileMenu = read("src", "components", "editorial", "mobile-menu.tsx");
    expect(mobileMenu).toContain("Sheet");
    expect(mobileMenu).toContain("SheetContent");
    expect(mobileMenu).toContain("masthead-sheet");
    expect(mobileMenu).toContain("Đóng menu");
    expect(mobileMenu).toContain("Điều hướng chính trong menu");
    expect(mobileMenu).toContain("useId");
    expect(mobileMenu).toContain("new MutationObserver");
    expect(mobileMenu).toContain("onToggleTheme");

    const articleCard = read("src", "components", "editorial", "article-card.tsx");
    for (const variant of ["feature", "sheet", "clipping", "note", "rank"]) {
      expect(articleCard, variant).toContain(`data-variant="${variant}"`);
    }
    expect(articleCard).toContain("toSiteIsoString");
    expect(articleCard).toContain("formatDateShort");
  });

  it("exposes the full editorial set in /lab section 12 with static and interactive demos", () => {
    expect(labSource).toContain("12 · Biên tập");
    expect(labSource).toContain("EditorialShowcase");
    for (const name of [
      "Masthead",
      "Footer",
      "ArticleCard",
      "SectionHeading",
      "Breadcrumb",
      "Toc",
    ]) {
      expect(showcaseSource, name).toContain(name);
    }
    for (const variant of ["feature", "sheet", "clipping", "note", "rank"]) {
      expect(showcaseSource, variant).toContain(`variant="${variant}"`);
    }
    for (const name of ["TrendingList", "NewsletterForm", "SearchDialog"]) {
      expect(interactiveSource, name).toContain(name);
    }
    expect(interactiveSource).toContain("mockNewsletterSubmit");
    expect(interactiveSource).toContain("DEMO_TRENDING_RANGES");
    expect(interactiveSource).not.toMatch(/\bfetch\(/);
    expect(interactiveSource.startsWith('"use client";')).toBe(true);
    expect(showcaseSource).not.toContain('"use client"');
    expect(showcaseSource).not.toMatch(/\bfetch\(/);
  });
});
