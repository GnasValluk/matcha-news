import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { TaxonomyPageData } from "@/features/taxonomy/types";
import { MASCOT_ASSETS } from "@/lib/mascot";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import {
  OG_CACHE_IMMUTABLE,
  OG_CACHE_SHORT,
  OG_EDITORIAL_BYLINE,
  OG_HEIGHT,
  OG_MAX_BYTES,
  OG_STAMP,
  OG_TITLE_MAX_WIDTH,
  OG_WIDTH,
  buildOgArticleModel,
  buildOgAuthorModel,
  buildOgCategoryModel,
  buildOgModel,
  estimateOgTextWidth,
  fitOgDek,
  fitOgTitle,
  getOgSubjectVersion,
  normalizeOgText,
  ogArticleVersion,
  ogAuthorVersion,
  ogCategoryVersion,
  ogContentVersion,
  parseOgVersion,
  splitOgGraphemes,
  wrapOgText,
} from "@/features/og/model";
import {
  buildArticleOgImageMeta,
  buildArticleOgImageUrl,
  buildStaticOgImageMeta,
  buildTaxonomyOgImageMeta,
  buildTaxonomyOgImageUrl,
} from "@/features/og/metadata";
import { buildOgElement, readPngSize, renderOgImage } from "@/features/og/render";
import { handleOgRequest, type OgHandlerDeps, type OgRequestTarget } from "@/features/og/handler";
import { loadOgFallbackPng } from "@/features/og/assets";
import { OG_ROUTE_KINDS } from "@/features/og/types";
import type {
  OgArticleSubject,
  OgAuthorSubject,
  OgCategorySubject,
  OgImageModel,
  OgKind,
  OgSubject,
} from "@/features/og/types";

const REQUIRED_TITLE = "Trí tuệ nhân tạo và tương lai của báo chí Việt Nam";

const ARTICLE_SUBJECT: OgArticleSubject = {
  slug: "tri-tue-nhan-tao-va-tuong-lai-bao-chi",
  title: REQUIRED_TITLE,
  articleType: "explainer",
  categorySlug: "cong-nghe",
  categoryName: "Công nghệ",
  authorName: "Nguyễn Thị Phương Thảo",
  publishedAt: "2026-12-20T03:00:00.000Z",
  contentVersion: 3,
};

const CATEGORY_SUBJECT: OgCategorySubject = {
  slug: "cong-nghe",
  name: "Công nghệ",
  description: "Công nghệ đặt trong đời sống con người, không phải thông cáo báo chí.",
};

const AUTHOR_SUBJECT: OgAuthorSubject = {
  slug: "nguyen-thi-phuong-thao",
  displayName: "Nguyễn Thị Phương Thảo",
  bio: "Phóng viên công nghệ, theo dõi AI và tác động của nền tảng số.",
  expertise: ["Công nghệ", "Trí tuệ nhân tạo"],
};

const SITE = "https://matchanews.example";

function expectTitleFits(lines: readonly string[], fontSize: number, maxLines: number): void {
  expect(lines.length).toBeGreaterThan(0);
  expect(lines.length).toBeLessThanOrEqual(maxLines);
  for (const line of lines) {
    expect(line).toBe(line.trim());
    expect(line).toBe(line.normalize("NFC"));
    // Không cắt đôi grapheme/dấu tiếng Việt.
    expect(splitOgGraphemes(line).join("")).toBe(line);
    expect(estimateOgTextWidth(line, fontSize)).toBeLessThanOrEqual(OG_TITLE_MAX_WIDTH);
  }
}

describe("OG model — tự co chữ, ngắt dòng, giữ dấu tiếng Việt (P2-11)", () => {
  it("chuỗi bắt buộc dài có dấu: không cắt dấu, không tràn dòng, không mất từ", () => {
    const fitted = fitOgTitle(REQUIRED_TITLE);
    expect(fitted.truncated).toBe(false);
    expect(fitted.lines.join(" ")).toBe(REQUIRED_TITLE.normalize("NFC"));
    expect(fitted.lines.join(" ")).toBe(REQUIRED_TITLE);
    expectTitleFits(fitted.lines, fitted.fontSize, 4);
    expect(fitted.fontSize).toBeGreaterThanOrEqual(42);
    // Tự co theo độ dài: tiêu đề ngắn hơn dùng cỡ lớn hơn.
    const short = fitOgTitle("Matcha");
    expect(short.lines).toEqual(["Matcha"]);
    expect(short.fontSize).toBeGreaterThanOrEqual(fitted.fontSize);
    expect(short.truncated).toBe(false);
  });

  it("có dek giới hạn 3 dòng; tiêu đề quá dài thì co tới cỡ nhỏ nhất rồi ellipsis", () => {
    const withDek = fitOgTitle(REQUIRED_TITLE, { maxLines: 3 });
    expect(withDek.lines.join(" ")).toBe(REQUIRED_TITLE);
    expect(withDek.lines.length).toBeLessThanOrEqual(3);
    expectTitleFits(withDek.lines, withDek.fontSize, 3);

    const veryLong = `${REQUIRED_TITLE} `.repeat(6).trim();
    const fitted = fitOgTitle(veryLong);
    expect(fitted.truncated).toBe(true);
    expect(fitted.fontSize).toBe(42);
    expect(fitted.lines).toHaveLength(4);
    expect(fitted.lines[3]?.endsWith("…")).toBe(true);
    expectTitleFits(fitted.lines, fitted.fontSize, 4);
    expect(fitted.lines.join(" ")).not.toBe(veryLong);
  });

  it("dek tối đa 2 dòng, cắt bằng ellipsis ở cuối dòng 2; rỗng thì không có dòng", () => {
    expect(fitOgDek("   ")).toMatchObject({ lines: [], truncated: false });
    const short = fitOgDek("Mô tả ngắn gọn cho chuyên mục.");
    expect(short.lines).toEqual(["Mô tả ngắn gọn cho chuyên mục."]);
    expect(short.truncated).toBe(false);
    const long = fitOgDek(`${CATEGORY_SUBJECT.description} `.repeat(8).trim());
    expect(long.truncated).toBe(true);
    expect(long.lines).toHaveLength(2);
    expect(long.lines[1]?.endsWith("…")).toBe(true);
    for (const line of long.lines) {
      expect(estimateOgTextWidth(line, long.fontSize)).toBeLessThanOrEqual(1008);
    }
  });

  it("từ quá dài bị ngắt theo grapheme, không mất ký tự; text NFD được chuẩn hoá NFC", () => {
    const word = "đườngđườngđườngđườngđườngđườngđườngđường";
    const lines = wrapOgText(word, 70, 300);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join("")).toBe(word.normalize("NFC"));
    for (const line of lines) {
      expect(estimateOgTextWidth(line, 70)).toBeLessThanOrEqual(300);
    }

    const nfd = REQUIRED_TITLE.normalize("NFD");
    expect(nfd).not.toBe(REQUIRED_TITLE);
    expect(normalizeOgText(nfd)).toBe(REQUIRED_TITLE);
    expect(normalizeOgText("  Trí\u0000 tuệ\n nhân   tạo\tViệt Nam  ")).toBe(
      "Trí tuệ nhân tạo Việt Nam",
    );
    expect(normalizeOgText(null)).toBe("");
    expect(normalizeOgText(undefined)).toBe("");
    expect(splitOgGraphemes("Tiếng Việt").join("")).toBe("Tiếng Việt");
    expect(splitOgGraphemes("")).toEqual([]);
  });

  it("version: bài viết theo content_version; category/author theo hash nội dung; parse chặt", () => {
    expect(ogArticleVersion({ contentVersion: 3 })).toBe("3");
    expect(ogArticleVersion({ contentVersion: 0 })).toBe("1");
    expect(ogArticleVersion({ contentVersion: 2.9 })).toBe("2");
    expect(ogArticleVersion({ contentVersion: Number.NaN })).toBe("1");
    expect(getOgSubjectVersion("article", { ...ARTICLE_SUBJECT, contentVersion: 7 })).toBe("7");

    const catA = ogCategoryVersion(CATEGORY_SUBJECT);
    const catB = ogCategoryVersion({ ...CATEGORY_SUBJECT, description: "Mô tả khác" });
    expect(catA).toMatch(/^[0-9a-f]{8}$/);
    expect(catA).toBe(ogCategoryVersion({ ...CATEGORY_SUBJECT }));
    expect(catA).not.toBe(catB);
    expect(catA).toBe(
      ogContentVersion("category", CATEGORY_SUBJECT.slug, CATEGORY_SUBJECT.name, CATEGORY_SUBJECT.description),
    );
    expect(getOgSubjectVersion("category", CATEGORY_SUBJECT)).toBe(catA);

    const authorA = ogAuthorVersion(AUTHOR_SUBJECT);
    expect(authorA).toMatch(/^[0-9a-f]{8}$/);
    expect(authorA).toBe(ogAuthorVersion({ ...AUTHOR_SUBJECT, expertise: [...AUTHOR_SUBJECT.expertise] }));
    expect(authorA).not.toBe(ogAuthorVersion({ ...AUTHOR_SUBJECT, bio: "Bio khác" }));
    expect(authorA).not.toBe(ogAuthorVersion({ ...AUTHOR_SUBJECT, expertise: ["AI"] }));
    expect(getOgSubjectVersion("author", AUTHOR_SUBJECT)).toBe(authorA);

    expect(parseOgVersion("3")).toBe("3");
    expect(parseOgVersion(" a1b2c3D4 ")).toBe("a1b2c3d4");
    for (const bad of [null, undefined, "", "abc_def", "v1.2", "x".repeat(25), "tiếng-việt"]) {
      expect(parseOgVersion(bad), String(bad)).toBeNull();
    }
    expect(Object.keys(OG_ROUTE_KINDS)).toEqual(["bai-viet", "chu-de", "tac-gia"]);
  });

  it("model bài viết: kicker category + loại bài, tác giả + ngày VN, stamp, watermark trụ cột", () => {
    const model = buildOgArticleModel(ARTICLE_SUBJECT);
    expect(model).toMatchObject({
      kind: "article",
      slug: ARTICLE_SUBJECT.slug,
      kicker: "Công nghệ · Giải thích",
      title: REQUIRED_TITLE,
      byline: "Nguyễn Thị Phương Thảo",
      dateText: "20/12/2026",
      stamp: OG_STAMP,
      watermarkSrc: "/illustrations/spots/spot-cong-nghe.svg",
    });
    expect(model.dek).toBeUndefined();
    expect(model).toEqual(
      buildOgModel("article", { ...ARTICLE_SUBJECT, contentVersion: 9 }),
    );

    const fallback = buildOgArticleModel({
      ...ARTICLE_SUBJECT,
      title: "   ",
      articleType: "không-rõ",
      categorySlug: "khong-co",
      categoryName: "  ",
      authorName: "",
      publishedAt: "không-phải-ngày",
    });
    expect(fallback.title).toBe(SITE_NAME);
    expect(fallback.kicker).toBe("Bài viết · Bài viết");
    expect(fallback.byline).toBe(OG_EDITORIAL_BYLINE);
    expect(fallback.dateText).toBeUndefined();
    expect(fallback.watermarkSrc).toBe(MASCOT_ASSETS.face512);
  });

  it("model chuyên mục (dek = mô tả) và tác giả (dek = bio, watermark Matchi)", () => {
    const category = buildOgCategoryModel(CATEGORY_SUBJECT);
    expect(category).toMatchObject({
      kind: "category",
      slug: "cong-nghe",
      kicker: "Chuyên mục",
      title: "Công nghệ",
      dek: CATEGORY_SUBJECT.description,
      byline: OG_EDITORIAL_BYLINE,
      watermarkSrc: "/illustrations/spots/spot-cong-nghe.svg",
    });
    expect(buildOgModel("category", { ...CATEGORY_SUBJECT, description: "" }).dek).toBe(
      SITE_TAGLINE,
    );

    const author = buildOgAuthorModel(AUTHOR_SUBJECT);
    expect(author).toMatchObject({
      kind: "author",
      slug: AUTHOR_SUBJECT.slug,
      kicker: "Tác giả",
      title: AUTHOR_SUBJECT.displayName,
      dek: AUTHOR_SUBJECT.bio,
      watermarkSrc: MASCOT_ASSETS.face512,
    });
    const blank = buildOgAuthorModel({ ...AUTHOR_SUBJECT, displayName: "", bio: "" });
    expect(blank.title).toBe("Ban biên tập");
    expect(blank.dek).toBe(SITE_TAGLINE);
  });
});

describe("OG metadata — URL tuyệt đối kèm version, width/height/alt, Twitter (P2-11)", () => {
  it("bài viết: URL /api/og/bai-viet/{slug}?v={contentVersion}, 1200×630, type image/png", () => {
    const meta = buildArticleOgImageMeta(
      `${SITE}///`,
      { slug: ARTICLE_SUBJECT.slug, contentVersion: 3 },
      REQUIRED_TITLE,
    );
    expect(meta).toEqual({
      url: `${SITE}/api/og/bai-viet/${ARTICLE_SUBJECT.slug}?v=3`,
      width: 1200,
      height: 630,
      alt: REQUIRED_TITLE,
      type: "image/png",
    });
    expect(buildArticleOgImageUrl(SITE, "slug-khac", 1)).toBe(
      `${SITE}/api/og/bai-viet/slug-khac?v=1`,
    );
    expect(buildArticleOgImageUrl("https://matchanews.example/", "slug-khac", 12)).toBe(
      "https://matchanews.example/api/og/bai-viet/slug-khac?v=12",
    );
  });

  it("category/tác giả dùng template động; tag không có template → ảnh tĩnh thương hiệu", () => {
    const categoryData = {
      kind: "category",
      category: CATEGORY_SUBJECT,
    } as unknown as TaxonomyPageData;
    const authorData = {
      kind: "author",
      author: {
        slug: AUTHOR_SUBJECT.slug,
        name: AUTHOR_SUBJECT.displayName,
        bio: AUTHOR_SUBJECT.bio,
        expertise: AUTHOR_SUBJECT.expertise,
      },
    } as unknown as TaxonomyPageData;
    const tagData = {
      kind: "tag",
      tag: { slug: "matcha", name: "Matcha", description: "Trà xanh" },
    } as unknown as TaxonomyPageData;

    const categoryUrl = buildTaxonomyOgImageUrl(SITE, categoryData);
    expect(categoryUrl).toBe(
      `${SITE}/api/og/chu-de/cong-nghe?v=${ogCategoryVersion(CATEGORY_SUBJECT)}`,
    );
    expect(buildTaxonomyOgImageMeta(SITE, categoryData, "Công nghệ - Chuyên mục")).toEqual({
      url: categoryUrl,
      width: OG_WIDTH,
      height: OG_HEIGHT,
      alt: "Công nghệ - Chuyên mục",
      type: "image/png",
    });

    const authorMeta = buildTaxonomyOgImageMeta(SITE, authorData, "Tác giả");
    expect(authorMeta.url).toBe(
      `${SITE}/api/og/tac-gia/${AUTHOR_SUBJECT.slug}?v=${ogAuthorVersion(AUTHOR_SUBJECT)}`,
    );
    expect(authorMeta.width).toBe(1200);
    expect(authorMeta.height).toBe(630);

    expect(buildTaxonomyOgImageUrl(SITE, tagData)).toBeNull();
    const tagMeta = buildTaxonomyOgImageMeta(SITE, tagData, "Matcha - Thẻ chủ đề");
    expect(tagMeta).toEqual(buildStaticOgImageMeta("Matcha - Thẻ chủ đề"));
    expect(tagMeta.url).toBe("/brand/og-logo-1200x630.png");
    expect(tagMeta.width).toBe(1200);
    expect(tagMeta.height).toBe(630);
  });
});

describe("OG element — template JSX dùng font/asset tĩnh (P2-11)", () => {
  it("render chuỗi tiếng Việt dài thành các dòng riêng, có kicker/stamp/byline/ngày/watermark", () => {
    const model = buildOgArticleModel(ARTICLE_SUBJECT);
    const fitted = fitOgTitle(REQUIRED_TITLE);
    const markup = renderToStaticMarkup(
      buildOgElement(model, {
        wordmark: "data:image/svg+xml;base64,PHN2Zy8+",
        watermark: "data:image/svg+xml;base64,PHN2Zy8+",
      }),
    );
    expect(markup).toContain("Công nghệ · Giải thích");
    expect(markup).toContain(OG_STAMP);
    expect(markup).toContain("Nguyễn Thị Phương Thảo");
    expect(markup).toContain("· 20/12/2026");
    expect(markup).toContain('width="242" height="40"');
    for (const line of fitted.lines) {
      expect(markup).toContain(`>${line}</div>`);
    }
    expect(markup).not.toContain("undefined");
    expect(markup).not.toContain("NaN");
  });

  it("model có dek hiển thị dek 2 dòng; model không dek không có khối dek", () => {
    const category = buildOgCategoryModel(CATEGORY_SUBJECT);
    const markup = renderToStaticMarkup(
      buildOgElement(category, {
        wordmark: "data:image/svg+xml;base64,PHN2Zy8+",
        watermark: "data:image/svg+xml;base64,PHN2Zy8+",
      }),
    );
    for (const line of fitOgDek(CATEGORY_SUBJECT.description).lines) {
      expect(markup).toContain(`>${line}</div>`);
    }
    expect(markup).toContain("Chuyên mục");
    expect(markup).not.toContain("20/12/2026");
  });
});

describe("OG render thật bằng next/og + font TTF trong repo (P2-11)", () => {
  it("bài viết với chuỗi tiếng Việt có dấu dài: PNG 1200×630, < 300KB", async () => {
    const bytes = await renderOgImage(buildOgArticleModel(ARTICLE_SUBJECT));
    expect(Buffer.isBuffer(bytes)).toBe(true);
    expect(bytes.length).toBeGreaterThan(2_000);
    expect(bytes.length).toBeLessThanOrEqual(OG_MAX_BYTES);
    expect(bytes.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
    expect(readPngSize(bytes)).toEqual({ width: OG_WIDTH, height: OG_HEIGHT });
  }, 30_000);

  it("chuyên mục (spot SVG) + tác giả (mặt Matchi PNG) đều render đúng kích thước", async () => {
    const category = await renderOgImage(buildOgCategoryModel(CATEGORY_SUBJECT));
    const author = await renderOgImage(buildOgAuthorModel(AUTHOR_SUBJECT));
    for (const bytes of [category, author]) {
      expect(bytes.length).toBeGreaterThan(2_000);
      expect(bytes.length).toBeLessThanOrEqual(OG_MAX_BYTES);
      expect(readPngSize(bytes)).toEqual({ width: OG_WIDTH, height: OG_HEIGHT });
    }
  }, 30_000);

  it("fallback tĩnh thương hiệu tồn tại đúng 1200×630 và dưới 300KB", () => {
    const fallback = loadOgFallbackPng();
    expect(fallback.length).toBeLessThanOrEqual(OG_MAX_BYTES);
    expect(readPngSize(fallback)).toEqual({ width: OG_WIDTH, height: OG_HEIGHT });
  });

  it("font TTF + giấy phép + tracing config có trong repo; không thêm dependency OG ngoài next/og", () => {
    const read = (...parts: string[]): string =>
      readFileSync(path.join(process.cwd(), ...parts), "utf8");
    const pkg = JSON.parse(read("package.json")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    for (const banned of ["@vercel/og", "satori", "resvg-js", "@resvg/resvg-js"]) {
      expect({ ...pkg.dependencies, ...pkg.devDependencies }).not.toHaveProperty(banned);
    }
    for (const file of [
      "Fraunces72pt-SemiBold.ttf",
      "BeVietnamPro-SemiBold.ttf",
      "BeVietnamPro-Regular.ttf",
    ]) {
      expect(read("src", "assets", "fonts", file).length).toBeGreaterThan(50_000);
    }
    expect(read("src", "assets", "fonts", "OFL-Fraunces.txt")).toContain("SIL OPEN FONT LICENSE");
    expect(read("src", "assets", "fonts", "OFL-BeVietnamPro.txt")).toContain(
      "SIL OPEN FONT LICENSE",
    );
    const nextConfig = read("next.config.ts");
    expect(nextConfig).toContain("outputFileTracingIncludes");
    expect(nextConfig).toContain("./src/assets/fonts/*.ttf");
  });
});

describe("OG handler — immutable khi đúng version, fallback tĩnh khi thiếu/cũ/lỗi (P2-11)", () => {
  const FALLBACK_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
  const DYNAMIC_BYTES = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(512, 7),
  ]);

  function makeDeps(overrides: Partial<OgHandlerDeps> = {}): OgHandlerDeps {
    return {
      loadSubject: async () => null,
      render: async () => DYNAMIC_BYTES,
      loadFallback: () => FALLBACK_BYTES,
      timeoutMs: 500,
      ...overrides,
    };
  }

  async function body(response: Response): Promise<Buffer> {
    return Buffer.from(await response.arrayBuffer());
  }

  it("bài viết/chuyên mục/tác giả đúng version → PNG động, Cache-Control immutable", async () => {
    const subjects: Record<OgKind, OgSubject> = {
      article: ARTICLE_SUBJECT,
      category: CATEGORY_SUBJECT,
      author: AUTHOR_SUBJECT,
    };
    for (const routeKey of Object.keys(OG_ROUTE_KINDS) as Array<keyof typeof OG_ROUTE_KINDS>) {
      const kind = OG_ROUTE_KINDS[routeKey];
      const subject = subjects[kind];
      const version =
        kind === "article"
          ? getOgSubjectVersion("article", subject as OgArticleSubject)
          : kind === "category"
            ? getOgSubjectVersion("category", subject as OgCategorySubject)
            : getOgSubjectVersion("author", subject as OgAuthorSubject);
      const models: OgImageModel[] = [];
      const target: OgRequestTarget = { kind: routeKey, slug: subject.slug, version };
      const response = await handleOgRequest(
        target,
        makeDeps({
          loadSubject: async (requestedKind, slug) =>
            requestedKind === kind && slug === subject.slug ? subject : null,
          render: async (model) => {
            models.push(model);
            return DYNAMIC_BYTES;
          },
        }),
      );
      expect(response.status, routeKey).toBe(200);
      expect(response.headers.get("content-type")).toBe("image/png");
      expect(response.headers.get("cache-control")).toBe(OG_CACHE_IMMUTABLE);
      expect(response.headers.get("cache-control")).toContain("immutable");
      expect(response.headers.get("cache-control")).toContain("max-age=31536000");
      expect(response.headers.get("x-og-source")).toBe("dynamic");
      expect(response.headers.get("x-og-reason")).toBeNull();
      expect(await body(response)).toEqual(DYNAMIC_BYTES);
      expect(models).toHaveLength(1);
      expect(models[0]?.kind).toBe(kind);
    }
  });

  it("version cũ/thiếu/sai định dạng → ảnh tĩnh, cache 300s, không render", async () => {
    let loadCalls = 0;
    let renderCalls = 0;
    const loadSubject = async (): Promise<OgSubject> => {
      loadCalls += 1;
      return ARTICLE_SUBJECT;
    };
    for (const version of ["2", "999", null, "abc_def", "x".repeat(25)]) {
      const response = await handleOgRequest(
        { kind: "bai-viet", slug: ARTICLE_SUBJECT.slug, version },
        makeDeps({
          loadSubject,
          render: async () => {
            renderCalls += 1;
            return DYNAMIC_BYTES;
          },
        }),
      );
      expect(response.headers.get("cache-control"), String(version)).toBe(OG_CACHE_SHORT);
      expect(response.headers.get("cache-control")).not.toContain("immutable");
      expect(response.headers.get("x-og-source")).toBe("fallback");
      expect(response.headers.get("x-og-reason")).toBe(
        version === null || version === "abc_def" || version.length === 25
          ? "invalid-version"
          : "version-mismatch",
      );
      expect(await body(response)).toEqual(FALLBACK_BYTES);
    }
    // Version sai định dạng bị chặn trước khi chạm loader.
    expect(loadCalls).toBe(2);
    expect(renderCalls).toBe(0);
  });

  it("kind/slug sai → fallback trước khi chạm DB", async () => {
    let loadCalls = 0;
    const loadSubject = async (): Promise<null> => {
      loadCalls += 1;
      return null;
    };
    const cases: Array<{ target: OgRequestTarget; reason: string }> = [
      { target: { kind: "khac", slug: "cong-nghe", version: "1" }, reason: "invalid-kind" },
      { target: { kind: "chu-de", slug: "Slug Không Hợp Lệ", version: "1" }, reason: "invalid-slug" },
      { target: { kind: "chu-de", slug: "../etc/passwd", version: "1" }, reason: "invalid-slug" },
      { target: { kind: "chu-de", slug: "", version: "1" }, reason: "invalid-slug" },
    ];
    for (const { target, reason } of cases) {
      const response = await handleOgRequest(target, makeDeps({ loadSubject }));
      expect(response.headers.get("cache-control")).toBe(OG_CACHE_SHORT);
      expect(response.headers.get("x-og-reason")).toBe(reason);
      expect(await body(response)).toEqual(FALLBACK_BYTES);
    }
    expect(loadCalls).toBe(0);
  });

  it("không tìm thấy hoặc loader lỗi → fallback an toàn, chỉ log tên lỗi", async () => {
    const loaderError = new Error("postgres://user:secret@example.invalid/db");
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const missing = await handleOgRequest(
        { kind: "tac-gia", slug: "nguoi-khong-ton-tai", version: "1" },
        makeDeps({ loadSubject: async () => null }),
      );
      expect(missing.headers.get("x-og-reason")).toBe("not-found");
      expect(missing.headers.get("cache-control")).toBe(OG_CACHE_SHORT);

      const failed = await handleOgRequest(
        { kind: "bai-viet", slug: ARTICLE_SUBJECT.slug, version: "3" },
        makeDeps({
          loadSubject: async () => {
            throw loaderError;
          },
        }),
      );
      expect(failed.headers.get("x-og-reason")).toBe("not-found");
      expect(await body(failed)).toEqual(FALLBACK_BYTES);
      const logged = errorSpy.mock.calls.flat().join(" ");
      expect(logged).toContain("render failed");
      expect(logged).toContain("Error");
      expect(logged).not.toContain("secret");
      expect(logged).not.toContain("postgres://");
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("render lỗi/quá 300KB/timeout → fallback tĩnh cache ngắn, không lộ chi tiết lỗi", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const target: OgRequestTarget = { kind: "bai-viet", slug: ARTICLE_SUBJECT.slug, version: "3" };

      const thrown = await handleOgRequest(
        target,
        makeDeps({
          loadSubject: async () => ARTICLE_SUBJECT,
          render: async () => {
            throw new Error("satori internal secret detail");
          },
        }),
      );
      expect(thrown.headers.get("x-og-source")).toBe("fallback");
      expect(thrown.headers.get("x-og-reason")).toBe("render-error");
      expect(thrown.headers.get("cache-control")).toBe(OG_CACHE_SHORT);
      expect(await body(thrown)).toEqual(FALLBACK_BYTES);

      const oversized = await handleOgRequest(
        target,
        makeDeps({
          loadSubject: async () => ARTICLE_SUBJECT,
          render: async () => Buffer.alloc(OG_MAX_BYTES + 1, 1),
        }),
      );
      expect(oversized.headers.get("x-og-reason")).toBe("render-invalid");
      expect(await body(oversized)).toEqual(FALLBACK_BYTES);

      const empty = await handleOgRequest(
        target,
        makeDeps({
          loadSubject: async () => ARTICLE_SUBJECT,
          render: async () => Buffer.alloc(0),
        }),
      );
      expect(empty.headers.get("x-og-reason")).toBe("render-invalid");

      const timeout = await handleOgRequest(target, {
        loadSubject: async () => ARTICLE_SUBJECT,
        render: () => new Promise<Buffer>(() => {}),
        loadFallback: () => FALLBACK_BYTES,
        timeoutMs: 20,
      });
      expect(timeout.headers.get("x-og-source")).toBe("fallback");
      expect(timeout.headers.get("x-og-reason")).toBe("render-timeout");
      expect(timeout.headers.get("cache-control")).toBe(OG_CACHE_SHORT);
      expect(await body(timeout)).toEqual(FALLBACK_BYTES);

      const logged = errorSpy.mock.calls.flat().join(" ");
      expect(logged).not.toContain("secret");
      expect(logged).not.toContain("satori internal");
      expect(logged).toContain("timeout");
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("route nối handler đúng params + ?v=, Node runtime, force-dynamic", () => {
    const routeSource = readFileSync(
      path.join(process.cwd(), "src", "app", "api", "og", "[kind]", "[slug]", "route.ts"),
      "utf8",
    );
    expect(routeSource).toContain('export const runtime = "nodejs"');
    expect(routeSource).toContain('export const dynamic = "force-dynamic"');
    expect(routeSource).toContain("await context.params");
    expect(routeSource).toContain('searchParams.get("v")');
    expect(routeSource).toContain("handleOgRequest({ kind, slug, version })");
    expect(routeSource).not.toContain('"use client"');
    expect(routeSource).not.toContain("dangerouslySetInnerHTML");
  });
});
