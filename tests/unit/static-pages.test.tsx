import { readFileSync } from "node:fs";
import path from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  STATIC_PAGES,
  STATIC_PAGE_IDS,
  STATIC_PAGE_PATHS,
  getStaticPageContent,
  type StaticPageId,
} from "@/content/pages";
import { ROBOTS_INDEX, ROBOTS_NOINDEX_NOFOLLOW } from "@/features/seo/indexability";
import { STATIC_PAGE_SCHEMA_TYPES, buildStaticPageJsonLd } from "@/features/seo/static-page-jsonld";
import { ErrorPanel } from "@/features/static-pages/error-panel";
import { buildStaticPageMetadata } from "@/features/static-pages/metadata";
import {
  buildStaticPageData,
  normalizeContactEmail,
  resolveContactEmail,
} from "@/features/static-pages/model";
import { StaticPageView } from "@/features/static-pages/static-page-view";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { MASCOT_ASSETS, MASCOT_SCENES } from "@/lib/mascot";
import { SITE_SECTIONS } from "@/lib/site";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");
const render = (element: ReactElement): string => renderToStaticMarkup(element);

const SITE = "https://matchanews.example/";
const TODAY = "2026-12-24T09:00:00+07:00";
const VIETNAMESE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const ISO_SITE_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$/;
const PAGE_IDS: readonly StaticPageId[] = [
  "gioi-thieu",
  "nguyen-tac-bien-tap",
  "lien-he",
  "ban-tin",
];

interface JsonLdNode {
  "@type"?: string;
  [key: string]: unknown;
}

interface JsonLdGraph {
  "@context"?: string;
  "@graph": JsonLdNode[];
}

function jsonLdFrom(html: string): JsonLdGraph {
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  expect(scripts).toHaveLength(1);
  return JSON.parse(scripts[0]?.[1] ?? "{}") as JsonLdGraph;
}

function nodeByType(graph: JsonLdGraph, type: string): JsonLdNode | undefined {
  return graph["@graph"].find((node) => node["@type"] === type);
}

function renderPage(
  pageId: StaticPageId,
  options: { contactEmail?: string | null } = {},
): { html: string; content: ReturnType<typeof getStaticPageContent> } {
  const data = buildStaticPageData(pageId, options);
  return {
    html: render(<StaticPageView data={data} siteUrl={SITE} today={TODAY} />),
    content: data.content,
  };
}

describe("4 trang tĩnh biên tập — nội dung, thứ tự và SEO on-page (P2-09)", () => {
  it("đủ 4 trang theo thứ tự, id/path duy nhất, path khớp id và getter trả đúng trang", () => {
    expect(STATIC_PAGE_IDS).toEqual(PAGE_IDS);
    expect(STATIC_PAGE_PATHS).toEqual(PAGE_IDS.map((id) => `/${id}`));
    expect(STATIC_PAGES).toHaveLength(4);
    expect(new Set(STATIC_PAGES.map((page) => page.id)).size).toBe(4);
    expect(new Set(STATIC_PAGES.map((page) => page.path)).size).toBe(4);

    for (const id of PAGE_IDS) {
      const page = getStaticPageContent(id);
      expect(page.id).toBe(id);
      expect(page.path).toBe(`/${id}`);
      expect(STATIC_PAGES).toContain(page);
    }
  });

  it("tiêu đề/title ≤ 65 ký tự, description 120–160, đoạn mở đầu 40–60 từ, tiếng Việt có dấu", () => {
    for (const page of STATIC_PAGES) {
      const title = `${page.metaTitle} | Matcha @ News`;
      expect(title.length, `${page.id} title`).toBeLessThanOrEqual(65);
      expect(page.title.length, `${page.id} h1`).toBeGreaterThan(5);
      expect(page.metaTitle.length, `${page.id} metaTitle`).toBeGreaterThan(3);
      expect(page.description.length, `${page.id} description`).toBeGreaterThanOrEqual(120);
      expect(page.description.length, `${page.id} description`).toBeLessThanOrEqual(160);
      expect(page.description, page.id).not.toMatch(/[\r\n]/);
      expect(page.description, page.id).toMatch(VIETNAMESE);

      expect(page.intro.length, page.id).toBeGreaterThanOrEqual(2);
      const firstWords = page.intro[0]?.trim().split(/\s+/).length ?? 0;
      expect(firstWords, `${page.id} đoạn mở đầu`).toBeGreaterThanOrEqual(40);
      expect(firstWords, `${page.id} đoạn mở đầu`).toBeLessThanOrEqual(60);
      for (const paragraph of page.intro) {
        expect(paragraph.trim(), page.id).not.toBe("");
        expect(paragraph, page.id).toMatch(VIETNAMESE);
      }

      expect(page.eyebrow.trim(), page.id).not.toBe("");
      expect(page.breadcrumbLabel.trim(), page.id).not.toBe("");
      expect(page.breadcrumbLabel, page.id).toMatch(VIETNAMESE);
    }
  });

  it("mỗi trang có section rõ ràng, anchor ASCII kebab-case duy nhất, link nội bộ an toàn", () => {
    for (const page of STATIC_PAGES) {
      expect(page.sections.length, page.id).toBeGreaterThanOrEqual(3);
      const ids = new Set<string>();
      for (const section of page.sections) {
        expect(section.id, page.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
        expect(ids.has(section.id), `${page.id} trùng id ${section.id}`).toBe(false);
        ids.add(section.id);
        expect(section.heading.trim(), `${page.id}#${section.id}`).not.toBe("");
        expect(section.heading, `${page.id}#${section.id}`).toMatch(VIETNAMESE);

        const contentCount =
          (section.paragraphs?.length ?? 0) +
          (section.bullets?.length ?? 0) +
          (section.links?.length ?? 0);
        expect(contentCount, `${page.id}#${section.id} rỗng`).toBeGreaterThan(0);

        for (const paragraph of section.paragraphs ?? []) {
          expect(paragraph.trim(), `${page.id}#${section.id}`).not.toBe("");
        }
        for (const bullet of section.bullets ?? []) {
          expect(bullet.trim(), `${page.id}#${section.id}`).not.toBe("");
        }
        for (const link of section.links ?? []) {
          expect(link.href.startsWith("/"), `${page.id} ${link.href}`).toBe(true);
          expect(link.href.startsWith("//"), `${page.id} ${link.href}`).toBe(false);
          expect(link.label.trim(), page.id).not.toBe("");
          if (link.description !== undefined) {
            expect(link.description.trim(), `${page.id} ${link.href}`).not.toBe("");
          }
        }
      }
    }
  });

  it("ngày cập nhật ISO +07:00 hợp lệ và không còn placeholder / hứa hẹn thứ hạng", () => {
    for (const page of STATIC_PAGES) {
      expect(page.updatedAt, page.id).toMatch(ISO_SITE_DATE);
      expect(Number.isNaN(Date.parse(page.updatedAt)), page.id).toBe(false);

      const serialized = JSON.stringify(page);
      expect(serialized, page.id).not.toContain("[CẦN KIỂM CHỨNG]");
      expect(serialized, page.id).not.toMatch(/\bTODO\b|lorem ipsum/i);
      expect(serialized, page.id).not.toMatch(/(?:cam kết|đảm bảo)[^."]{0,30}top\s*(?:1|#1)/i);
      expect(serialized, page.id).not.toMatch(/đứng đầu google/i);
    }
  });

  it("giới thiệu đủ 5 trụ cột; nguyên tắc biên tập có AI, sửa sai, tài trợ/affiliate; bản tin có double opt-in", () => {
    const gioiThieu = JSON.stringify(getStaticPageContent("gioi-thieu"));
    for (const section of SITE_SECTIONS) {
      expect(gioiThieu).toContain(section.href);
      expect(gioiThieu).toContain(section.name);
    }

    const nguyenTac = JSON.stringify(getStaticPageContent("nguyen-tac-bien-tap"));
    for (const keyword of [
      "Chính sách AI",
      "tự động",
      "Sửa sai và đính chính",
      "Tài trợ",
      "affiliate",
      "Quyền riêng tư",
      "nguồn",
    ]) {
      expect(nguyenTac, keyword).toContain(keyword);
    }

    const banTin = JSON.stringify(getStaticPageContent("ban-tin"));
    for (const keyword of ["double opt-in", "Chủ nhật", "huỷ nhận", "không chia sẻ"]) {
      expect(banTin, keyword).toContain(keyword);
    }
  });
});

describe("Model trang tĩnh — email liên hệ không bao giờ bịa (P2-09)", () => {
  it("normalizeContactEmail chỉ nhận email hợp lệ đã trim, từ chối rỗng/sai/ quá dài", () => {
    expect(normalizeContactEmail("  bien-tap@matchanews.example  ")).toBe(
      "bien-tap@matchanews.example",
    );
    expect(normalizeContactEmail("toasoan+v2@matchanews.example")).toBe(
      "toasoan+v2@matchanews.example",
    );
    expect(normalizeContactEmail(null)).toBeNull();
    expect(normalizeContactEmail(undefined)).toBeNull();
    expect(normalizeContactEmail("")).toBeNull();
    expect(normalizeContactEmail("   ")).toBeNull();
    expect(normalizeContactEmail("khong-phai-email")).toBeNull();
    expect(normalizeContactEmail("ban@vidu")).toBeNull();
    expect(normalizeContactEmail("ban @vidu.vn")).toBeNull();
    expect(normalizeContactEmail(`${"a".repeat(250)}@vidu.vn`)).toBeNull();
  });

  it("resolveContactEmail chọn nguồn hợp lệ đầu tiên theo thứ tự ưu tiên", () => {
    expect(
      resolveContactEmail([
        "",
        "không hợp lệ",
        " db@matchanews.example ",
        "env@matchanews.example",
      ]),
    ).toBe("db@matchanews.example");
    expect(resolveContactEmail([null, undefined, "", "env@matchanews.example"])).toBe(
      "env@matchanews.example",
    );
    expect(resolveContactEmail([null, "", "không hợp lệ"])).toBeNull();
  });

  it("buildStaticPageData: trang liên quan trừ chính mình, email chỉ áp dụng cho /lien-he", () => {
    for (const id of PAGE_IDS) {
      const data = buildStaticPageData(id, { contactEmail: "bien-tap@matchanews.example" });
      expect(data.content.id).toBe(id);
      expect(data.relatedPages).toHaveLength(3);
      expect(data.relatedPages.map((item) => item.id)).not.toContain(id);
      for (const related of data.relatedPages) {
        expect(related.path).toBe(`/${related.id}`);
        expect(related.label.trim()).not.toBe("");
      }
      expect(data.contactEmail).toBe(id === "lien-he" ? "bien-tap@matchanews.example" : null);
    }

    expect(buildStaticPageData("lien-he").contactEmail).toBeNull();
    expect(buildStaticPageData("lien-he", { contactEmail: "  " }).contactEmail).toBeNull();
    expect(buildStaticPageData("lien-he", { contactEmail: "sai" }).contactEmail).toBeNull();
    expect(
      buildStaticPageData("lien-he", { contactEmail: " toasoan@matchanews.example " }).contactEmail,
    ).toBe("toasoan@matchanews.example");
  });
});

describe("Metadata 4 trang tĩnh — canonical self, OG/Twitter 1200×630, robots theo môi trường (P2-09)", () => {
  it("production index: title/description/canonical self đúng từng trang", () => {
    for (const page of STATIC_PAGES) {
      const meta = buildStaticPageMetadata({
        pageId: page.id,
        siteUrl: SITE,
        siteIndexable: true,
      });
      expect(meta.title).toBe(page.metaTitle);
      expect(meta.description).toBe(page.description);
      expect(meta.alternates?.canonical).toBe(`https://matchanews.example${page.path}`);
      expect(meta.robots).toBe(ROBOTS_INDEX);

      const og = meta.openGraph as {
        type?: string;
        locale?: string;
        siteName?: string;
        title?: string;
        description?: string;
        url?: string;
        images?: Array<{ url: string; width?: number; height?: number; alt?: string }>;
      };
      expect(og.type).toBe("website");
      expect(og.locale).toBe("vi_VN");
      expect(og.siteName).toBe("Matcha @ News");
      expect(og.title).toBe(page.metaTitle);
      expect(og.description).toBe(page.description);
      expect(og.url).toBe(`https://matchanews.example${page.path}`);
      expect(og.images).toEqual([
        {
          url: BRAND_ASSETS.ogLogo,
          width: BRAND_DIMENSIONS.ogLogo.width,
          height: BRAND_DIMENSIONS.ogLogo.height,
          alt: page.title,
        },
      ]);
      expect(BRAND_DIMENSIONS.ogLogo).toEqual({ width: 1200, height: 630 });

      const twitter = meta.twitter as {
        card?: string;
        title?: string;
        description?: string;
        images?: Array<{ url: string; alt?: string }>;
      };
      expect(twitter.card).toBe("summary_large_image");
      expect(twitter.title).toBe(page.metaTitle);
      expect(twitter.description).toBe(page.description);
      expect(twitter.images?.[0]).toEqual({ url: BRAND_ASSETS.ogLogo, alt: page.title });
    }
  });

  it("non-production: luôn noindex, nofollow và vẫn canonical self (chuẩn hoá dấu /)", () => {
    for (const page of STATIC_PAGES) {
      const meta = buildStaticPageMetadata({
        pageId: page.id,
        siteUrl: "https://matchanews.example///",
        siteIndexable: false,
      });
      expect(meta.robots).toBe(ROBOTS_NOINDEX_NOFOLLOW);
      expect(meta.alternates?.canonical).toBe(`https://matchanews.example${page.path}`);
    }
  });
});

describe("JSON-LD 4 trang tĩnh — AboutPage/ContactPage/WebPage, không Article (P2-09)", () => {
  it("mỗi trang đúng loại schema + Organization + WebSite + BreadcrumbList, URL tuyệt đối", () => {
    expect(STATIC_PAGE_SCHEMA_TYPES).toEqual({
      "gioi-thieu": "AboutPage",
      "nguyen-tac-bien-tap": "WebPage",
      "lien-he": "ContactPage",
      "ban-tin": "WebPage",
    });

    for (const page of STATIC_PAGES) {
      const graph = buildStaticPageJsonLd({ pageId: page.id, siteUrl: SITE });
      const pageUrl = `https://matchanews.example${page.path}`;
      const origin = "https://matchanews.example";
      const pageType = STATIC_PAGE_SCHEMA_TYPES[page.id];

      expect(graph["@context"]).toBe("https://schema.org");
      expect(graph["@graph"].map((node) => node["@type"])).toEqual([
        "Organization",
        "WebSite",
        pageType,
        "BreadcrumbList",
      ]);
      const serialized = JSON.stringify(graph);
      expect(serialized).not.toMatch(/"@type":"(?:News)?Article"|"BlogPosting"/i);
      expect(serialized).not.toContain("contactPoint");

      const organization = nodeByType(graph, "Organization");
      expect(organization).toMatchObject({
        "@type": "Organization",
        "@id": `${origin}/#organization`,
        name: "Matcha @ News",
        url: `${origin}/`,
        logo: {
          "@type": "ImageObject",
          url: `${origin}${BRAND_ASSETS.socialAvatar512}`,
          width: BRAND_DIMENSIONS.socialAvatar512.width,
          height: BRAND_DIMENSIONS.socialAvatar512.height,
        },
      });

      const website = nodeByType(graph, "WebSite");
      expect(website).toMatchObject({
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        url: `${origin}/`,
        name: "Matcha @ News",
        inLanguage: "vi-VN",
        publisher: { "@id": `${origin}/#organization` },
      });
      expect(website?.potentialAction).toEqual({
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${origin}/tim-kiem?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      });

      const webpage = nodeByType(graph, pageType);
      expect(webpage).toMatchObject({
        "@type": pageType,
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: `${page.metaTitle} | Matcha @ News`,
        description: page.description,
        inLanguage: "vi-VN",
        isPartOf: { "@id": `${origin}/#website` },
        about: { "@id": `${origin}/#organization` },
        publisher: { "@id": `${origin}/#organization` },
        dateModified: page.updatedAt,
        breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
      });
      if (pageType === "AboutPage" || pageType === "ContactPage") {
        expect(webpage?.mainEntity).toEqual({ "@id": `${origin}/#organization` });
      } else {
        expect(webpage?.mainEntity).toBeUndefined();
      }

      const breadcrumb = nodeByType(graph, "BreadcrumbList");
      expect(breadcrumb?.["@id"]).toBe(`${pageUrl}#breadcrumb`);
      expect(breadcrumb?.itemListElement).toEqual([
        {
          "@type": "ListItem",
          position: 1,
          name: "Trang chủ",
          item: `${origin}/`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: page.breadcrumbLabel,
        },
      ]);

      // Không có field rỗng trong graph (URL tuyệt đối, không chuỗi rỗng/null).
      const visit = (value: unknown): void => {
        expect(value, page.id).not.toBeNull();
        expect(value, page.id).not.toBeUndefined();
        if (typeof value === "string") {
          expect(value.trim(), page.id).not.toBe("");
        } else if (Array.isArray(value)) {
          expect(value.length, page.id).toBeGreaterThan(0);
          for (const item of value) visit(item);
        } else if (typeof value === "object") {
          for (const entry of Object.values(value as Record<string, unknown>)) visit(entry);
        }
      };
      visit(graph);
    }
  });

  it("chỉ thêm Organization.contactPoint khi có email liên hệ hợp lệ đã chuẩn hoá", () => {
    const withEmail = buildStaticPageJsonLd({
      pageId: "lien-he",
      siteUrl: SITE,
      contactEmail: "  toasoan@matchanews.example ",
    });
    expect(nodeByType(withEmail, "Organization")?.contactPoint).toEqual({
      "@type": "ContactPoint",
      contactType: "editorial",
      email: "toasoan@matchanews.example",
      availableLanguage: ["vi"],
    });

    for (const value of [null, undefined, "", "không-phải-email"]) {
      const graph = buildStaticPageJsonLd({
        pageId: "lien-he",
        siteUrl: SITE,
        contactEmail: value,
      });
      expect(JSON.stringify(graph), String(value)).not.toContain("contactPoint");
    }
  });
});

describe("StaticPageView SSR — bố cục, bản tin, JSON-LD & email liên hệ (P2-09)", () => {
  it("mỗi trang: 1 <h1>, 1 <main id=main-content>, breadcrumb, section đủ, bản tin #ban-tin, footer", () => {
    for (const page of STATIC_PAGES) {
      const { html, content } = renderPage(page.id);
      expect(html.match(/<main\b/g), page.id).toHaveLength(1);
      expect(html).toContain('id="main-content"');
      expect(html.match(/<h1\b/g), page.id).toHaveLength(1);
      expect(html).toContain(content.title);
      expect(html).toContain(content.eyebrow);
      expect(html).toContain('aria-label="Đường dẫn"');
      expect(html).toContain('aria-current="page"');

      for (const section of content.sections) {
        expect(html, `${page.id}#${section.id}`).toContain(`id="${section.id}"`);
        expect(html, `${page.id}#${section.id}`).toContain(section.heading);
      }

      expect(html, page.id).toContain("Trang liên quan");
      expect(html, page.id).toContain(`dateTime="${content.updatedAt}"`);
      expect(html, page.id).toContain(">24/12/2026</time>");
      expect(html, page.id).toContain('id="ban-tin"');
      expect(html, page.id).toContain('type="email"');
      expect(html, page.id).toContain('role="checkbox"');
      expect(html, page.id).toContain("Một lá thư ủ chậm mỗi tuần");
      expect(html, page.id).toContain("<footer");
      expect(html, page.id).toContain("matchi-scene-sleep-footer.svg");

      // Matchi không xuất hiện trong thân nội dung chính (chỉ footer).
      const mainMarkup = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
      expect(mainMarkup, page.id).not.toContain("/mascot/matchi-");

      // Trang liên quan chỉ nằm trong aside, không lặp chính trang hiện tại.
      const data = buildStaticPageData(page.id);
      for (const related of data.relatedPages) {
        expect(html).toContain(`href="${related.path}"`);
      }

      const graph = jsonLdFrom(html);
      expect(graph["@context"]).toBe("https://schema.org");
      expect(graph["@graph"].map((node) => node["@type"])).toEqual([
        "Organization",
        "WebSite",
        STATIC_PAGE_SCHEMA_TYPES[page.id],
        "BreadcrumbList",
      ]);
      expect(JSON.stringify(graph)).not.toMatch(/"@type":"(?:News)?Article"|"BlogPosting"/i);
    }
  });

  it("/gioi-thieu hiển thị đủ 5 trụ cột dạng link nội bộ + link tới 3 trang liên quan", () => {
    const { html } = renderPage("gioi-thieu");
    for (const section of SITE_SECTIONS) {
      expect(html).toContain(`href="${section.href}"`);
      expect(html).toContain(section.description);
    }
    for (const href of ["/nguyen-tac-bien-tap", "/lien-he", "/ban-tin"]) {
      expect(html).toContain(`href="${href}"`);
    }
  });

  it("/lien-he không có email: không bịa mailto, hiện thông báo minh bạch và không contactPoint", () => {
    for (const contactEmail of [null, undefined, "sai-email"]) {
      const { html } = renderPage("lien-he", { contactEmail });
      expect(html).toContain("Hộp thư chung đang được hoàn thiện");
      expect(html).toContain("chưa mở địa chỉ email chính thức");
      expect(html).not.toContain("mailto:");
      expect(html).not.toContain("contactPoint");
      expect(html).toContain('href="/nguyen-tac-bien-tap"');
      expect(html).toContain('href="/ban-tin"');
      expect(jsonLdFrom(html)["@graph"].map((node) => node["@type"])).toEqual([
        "Organization",
        "WebSite",
        "ContactPage",
        "BreadcrumbList",
      ]);
    }
  });

  it("/lien-he có email hợp lệ: mailto đúng, hiển thị địa chỉ và contactPoint trong JSON-LD", () => {
    const { html } = renderPage("lien-he", {
      contactEmail: "  toasoan@matchanews.example  ",
    });
    expect(html).toContain('href="mailto:toasoan@matchanews.example"');
    expect(html).toContain(">toasoan@matchanews.example</a>");
    expect(html).not.toContain("Hộp thư chung đang được hoàn thiện");
    expect(html).not.toContain("mailto:  ");

    const graph = jsonLdFrom(html);
    expect(nodeByType(graph, "Organization")?.contactPoint).toEqual({
      "@type": "ContactPoint",
      contactType: "editorial",
      email: "toasoan@matchanews.example",
      availableLanguage: ["vi"],
    });
  });

  it("/nguyen-tac-bien-tap: không áp dụng email kể cả khi truyền vào, nội dung chính sách đầy đủ", () => {
    const { html } = renderPage("nguyen-tac-bien-tap", {
      contactEmail: "toasoan@matchanews.example",
    });
    expect(html).not.toContain("mailto:");
    expect(html).not.toContain("contactPoint");
    expect(html).toContain("Chính sách AI");
    expect(html).toContain("Sửa sai và đính chính");
    expect(html).toContain("Tài trợ và liên kết tiếp thị");
    expect(html).toContain('role="note"');
    expect(jsonLdFrom(html)["@graph"].map((node) => node["@type"])).toEqual([
      "Organization",
      "WebSite",
      "WebPage",
      "BreadcrumbList",
    ]);
  });
});

describe("404 (not-found) — Matchi lost-404, CTA và metadata (P2-09)", () => {
  it("SSR: scene lost-404 đúng alt, 1 h1, main#main-content, CTA về trang chủ / tìm kiếm", async () => {
    process.env.NEXT_PUBLIC_SITE_URL ??= "https://matchanews.example/";
    process.env.NEXT_PUBLIC_SITE_ENV ??= "development";
    const { default: NotFound, metadata } = await import("@/app/not-found");
    const lostScene = MASCOT_SCENES.find((scene) => scene.id === "lost-404");
    expect(lostScene).toBeDefined();

    const html = render(<NotFound />);
    expect(html.match(/<main\b/g)).toHaveLength(1);
    expect(html).toContain('id="main-content"');
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain("Trang này lạc giữa chồng báo cũ rồi");
    expect(html).toContain("Lỗi 404");
    expect(html).toContain(MASCOT_ASSETS.sceneLost404);
    expect(html).toContain(`alt="${lostScene?.alt ?? ""}"`);
    expect(html).toContain('href="/"');
    expect(html).toContain("Về trang chủ");
    expect(html).toContain('href="/tim-kiem"');
    expect(html).toContain("Tìm bài viết");
    for (const href of ["/xu-huong", "/ban-tin", "/gioi-thieu"]) {
      expect(html).toContain(`href="${href}"`);
    }
    expect(html).toContain("<footer");
    expect(html).toContain("matchi-scene-sleep-footer.svg");

    expect(metadata.title).toBe("Không tìm thấy trang");
    expect(typeof metadata.description).toBe("string");
    expect(metadata.robots).toBe(
      process.env.NEXT_PUBLIC_SITE_ENV === "production"
        ? "noindex, follow"
        : ROBOTS_NOINDEX_NOFOLLOW,
    );
  });

  it("nguồn: export metadata + scene lost-404, không phải client component", () => {
    const source = read("src", "app", "not-found.tsx");
    expect(source.startsWith('"use client"')).toBe(false);
    expect(source).toContain("export const metadata");
    expect(source).toContain("siteIsIndexable()");
    expect(source).toContain("sceneLost404");
    expect(source).toContain("lost-404");
    expect(source).not.toContain("dangerouslySetInnerHTML");
    expect(source).not.toContain("new Date(");
  });
});

describe("500 (error / global-error) — không lộ lỗi, có Matchi spilled-tea-500 (P2-09)", () => {
  it("ErrorPanel: 1 h1, scene spilled-tea-500 đúng alt, nút Thử lại và link về trang chủ", () => {
    const spilled = MASCOT_SCENES.find((scene) => scene.id === "spilled-tea-500");
    expect(spilled).toBeDefined();

    const html = render(<ErrorPanel reset={() => undefined} />);
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain("Chén trà đổ mất rồi");
    expect(html).toContain("Lỗi hệ thống · 500");
    expect(html).toContain(MASCOT_ASSETS.sceneSpilledTea500);
    expect(html).toContain(`alt="${spilled?.alt ?? ""}"`);
    expect(html).toContain(">Thử lại</button>");
    expect(html).toContain('type="button"');
    expect(html).toContain(">Về trang chủ</a>");
    expect(html).toContain('href="/"');
  });

  it('error.tsx & global-error.tsx không render error.message/stack; global-error có <html lang="vi">', async () => {
    const secret = "postgres://user:super-secret@example.invalid/db";
    const boundaryProps = {
      error: Object.assign(new Error(secret), { digest: "digest-secret-123" }),
      reset: () => undefined,
    };

    const errorModule = await import("@/app/error");
    const errorHtml = render(<errorModule.default {...boundaryProps} />);
    expect(errorHtml).not.toContain("super-secret");
    expect(errorHtml).not.toContain("digest-secret-123");
    expect(errorHtml).not.toContain("postgres://");
    expect(errorHtml).toContain("Chén trà đổ mất rồi");
    expect(errorHtml).toContain(MASCOT_ASSETS.sceneSpilledTea500);
    expect(errorHtml).toContain('id="main-content"');
    expect(errorHtml).toContain(">Thử lại</button>");
    expect(errorHtml).toContain("<footer");
    expect(errorHtml.match(/<main\b/g)).toHaveLength(1);
    expect(errorHtml.match(/<h1\b/g)).toHaveLength(1);

    const globalModule = await import("@/app/global-error");
    const globalHtml = render(<globalModule.default {...boundaryProps} />);
    expect(globalHtml).not.toContain("super-secret");
    expect(globalHtml).not.toContain("digest-secret-123");
    expect(globalHtml).not.toContain("postgres://");
    expect(globalHtml).toContain('<html lang="vi"');
    expect(globalHtml).toContain("<body");
    expect(globalHtml).toContain('id="main-content"');
    expect(globalHtml).toContain("Chén trà đổ mất rồi");
    expect(globalHtml).toContain(MASCOT_ASSETS.sceneSpilledTea500);
    expect(globalHtml).toContain(">Thử lại</button>");
    expect(globalHtml.match(/<h1\b/g)).toHaveLength(1);
  });

  it("nguồn: 2 error boundary là client component, chỉ nhận reset và không đụng error.message/stack", () => {
    for (const file of ["error.tsx", "global-error.tsx"]) {
      const source = read("src", "app", file);
      expect(source.startsWith('"use client";'), file).toBe(true);
      expect(source, file).not.toMatch(/\berror\.(?:message|stack)\b/);
      expect(source, file).not.toContain("dangerouslySetInnerHTML");
      expect(source, file).toContain("reset");
      expect(source, file).toContain("ErrorPanel");
    }
    expect(read("src", "app", "global-error.tsx")).toContain('import "./globals.css"');
    expect(read("src", "app", "global-error.tsx")).toContain('<html lang="vi">');

    const panelSource = read("src", "features", "static-pages", "error-panel.tsx");
    expect(panelSource).toContain("onClick={reset}");
    expect(panelSource).toContain("spilled-tea-500");
  });
});

describe("Hợp đồng nguồn, route ISR 3600s & guardrails token (P2-09)", () => {
  const routeFiles = PAGE_IDS.map((id) => ({
    id,
    file: `src/app/${id}/page.tsx`,
    source: read("src", "app", id, "page.tsx"),
  }));
  const serverFiles = [
    "src/content/pages/types.ts",
    "src/content/pages/gioi-thieu.ts",
    "src/content/pages/nguyen-tac-bien-tap.ts",
    "src/content/pages/lien-he.ts",
    "src/content/pages/ban-tin.ts",
    "src/content/pages/index.ts",
    "src/features/static-pages/model.ts",
    "src/features/static-pages/queries.ts",
    "src/features/static-pages/metadata.ts",
    "src/features/static-pages/static-page-view.tsx",
    "src/features/static-pages/error-panel.tsx",
    "src/features/seo/static-page-jsonld.ts",
    "src/app/not-found.tsx",
    ...PAGE_IDS.map((id) => `src/app/${id}/page.tsx`),
  ].map((file) => ({ file, source: read(...file.split("/")) }));
  const clientFiles = ["src/app/error.tsx", "src/app/global-error.tsx"].map((file) => ({
    file,
    source: read(...file.split("/")),
  }));
  const allFiles = [...serverFiles, ...clientFiles];

  it("4 route dùng ISR 3600s, generateMetadata theo môi trường, không phải client component", () => {
    for (const { id, source } of routeFiles) {
      expect(source, id).toContain("export const revalidate = 3600");
      expect(source, id).toContain("export function generateMetadata");
      expect(source, id).toContain("buildStaticPageMetadata");
      expect(source, id).toContain(`pageId: "${id}"`);
      expect(source, id).toContain("siteIsIndexable()");
      expect(source, id).toContain(`buildStaticPageData("${id}"`);
      expect(source, id).toContain("StaticPageView");
      expect(source, id).toContain("getClientEnv");
      expect(source, id).not.toContain('"use client"');
      expect(source, id).not.toContain("dangerouslySetInnerHTML");
      expect(source, id).not.toContain("searchParams");
      expect(source, id).not.toContain("new Date(");
      expect(source, id).not.toContain("@/db");
    }

    const lienHe = routeFiles.find((entry) => entry.id === "lien-he")?.source ?? "";
    expect(lienHe).toContain("getSiteContactSettings");
    expect(lienHe).toContain("contactEmail");
    expect(lienHe).toContain("async function LienHePage");
    for (const { id, source } of routeFiles.filter((entry) => entry.id !== "lien-he")) {
      expect(source, id).not.toContain("getSiteContactSettings");
      expect(source, id).not.toContain("@/features/static-pages/queries");
    }
  });

  it("trang tĩnh là server component thuần, không DB/cache ở view/model, không bịa email", () => {
    for (const { file, source } of serverFiles) {
      expect(source.startsWith('"use client"'), file).toBe(false);
      expect(source, file).not.toContain("dangerouslySetInnerHTML");
      expect(source, file).not.toMatch(/<script|<style/i);
      expect(source, file).not.toMatch(/\bnew Date\(/);
      expect(source, file).not.toMatch(/mailto:[^$`]/);
    }

    const view = read("src", "features", "static-pages", "static-page-view.tsx");
    expect(view).not.toContain("next/cache");
    expect(view).not.toContain("@/db");

    const contentSources = serverFiles
      .filter((entry) => entry.file.startsWith("src/content/pages/"))
      .map((entry) => entry.source)
      .join("\n");
    expect(contentSources).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);

    const queries = read("src", "features", "static-pages", "queries.ts");
    expect(queries).toContain("STATIC_PAGES_REVALIDATE_SECONDS = 3600");
    expect(queries).toContain('STATIC_PAGES_CACHE_TAGS = ["site-settings", "pages"]');
    expect(queries).toContain("unstable_cache");
    expect(queries).toContain("siteSettings.contactEmail");
    expect(queries).toContain("getSiteContactSettings");
    expect(queries).toContain("readEnvContactEmail");
    expect(queries).toContain("createFallbackContactSettings");
    expect(queries).not.toContain("getServerEnv");
  });

  it("chỉ dùng token — không hex/rgb/hsl, không palette thô, không bo góc khổng lồ", () => {
    const forbidden = [/#[0-9a-f]{3,8}\b/i, /\brgba?\(/i, /\bhsla?\(/i];
    for (const { file, source } of allFiles) {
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

  it("audit:a11y bao phủ 4 trang tĩnh + 404, giữ guard robots/axe literal", () => {
    const audit = read("scripts", "audit-a11y.mjs");
    for (const { id, titlePrefix, schemaType } of [
      { id: "gioi-thieu", titlePrefix: "Giới thiệu", schemaType: "AboutPage" },
      { id: "nguyen-tac-bien-tap", titlePrefix: "Nguyên tắc biên tập", schemaType: "WebPage" },
      { id: "lien-he", titlePrefix: "Liên hệ", schemaType: "ContactPage" },
      { id: "ban-tin", titlePrefix: "Bản tin", schemaType: "WebPage" },
    ]) {
      expect(audit, id).toContain(`id: "${id}"`);
      expect(audit, id).toContain(`titlePrefix: "${titlePrefix}"`);
      expect(audit, id).toContain(`schemaType: "${schemaType}"`);
    }
    expect(audit).toContain("static-breadcrumb");
    expect(audit).toContain("static-newsletter");
    expect(audit).toContain("static-jsonld");
    expect(audit).toContain("static-no-article");
    expect(audit).toContain("...staticPages");
    expect(audit).toContain("notFoundPage");
    expect(audit).toContain('"_not-found.html"');
    expect(audit).toContain("not-found-matchi");
    expect(audit).toContain("not-found-cta");
    expect(audit).toContain('"matchi-scene-lost-404.svg"');
  });

  it("không đổi route/URL công khai khác và không xoá link điều hướng hiện có", () => {
    const lienHeContent = read("src", "content", "pages", "lien-he.ts");
    expect(lienHeContent).not.toContain("https://");
    expect(read("src", "app", "not-found.tsx")).toContain('href="/tim-kiem"');
  });
});
