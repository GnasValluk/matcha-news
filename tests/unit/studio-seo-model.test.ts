import { describe, expect, it } from "vitest";
import {
  SEO_ARTICLE_TYPE_KEYS,
  SEO_ARTICLE_TYPE_LABELS,
  SEO_DESCRIPTION_MAX,
  SEO_DESCRIPTION_MIN,
  SEO_KEY_TAKEAWAYS_MAX,
  SEO_KEY_TAKEAWAYS_MIN,
  SEO_LEAD_MAX_WORDS,
  SEO_LEAD_MIN_WORDS,
  SEO_LONG_POST_WORDS,
  SEO_MIN_H2_FOR_LONG_POST,
  SEO_MIN_INTERNAL_LINKS,
  SEO_MIN_SOURCES,
  SEO_SECONDARY_KEYWORDS_MAX,
  SEO_TITLE_IDEAL_MAX,
  SEO_TITLE_MAX,
  SEO_TOC_WORDS,
  analyzeSeoContent,
  buildSeoOgPreview,
  buildSeoSerpPreview,
  evaluateSeoChecklist,
  normalizeArticleType,
  parseKeywordList,
  parseTakeawayList,
  type SeoEvaluationInput,
} from "@/features/studio/seo-model";

const CATEGORY_SLUG = "cong-nghe";
const SITE = "https://matchanews.example";

const LEAD_45_WORDS =
  "Trà sữa mùa đông ở Hà Nội đang trở thành thói quen của nhiều người trẻ mỗi khi gió lạnh tràn về. Quán nhỏ trong ngõ phố cổ luôn đông khách từ sáng sớm bởi hương trà ấm áp và vị ngọt dịu vừa phải.";

const VALID_DESCRIPTION =
  "Trà sữa mùa đông ở Hà Nội được nhiều bạn trẻ yêu thích bởi vị ấm, dễ uống. Dưới đây là kinh nghiệm chọn quán ngon, topping phù hợp và cách giữ ấm khi dạo phố.";

function textNode(text: string, href?: string) {
  return {
    type: "text",
    text,
    ...(href
      ? {
          marks: [
            { type: "link", attrs: { href } },
            { type: "bold" },
          ],
        }
      : {}),
  };
}

function paragraph(...content: unknown[]) {
  return { type: "paragraph", content };
}

function heading(level: number, text: string) {
  return { type: "heading", attrs: { level }, content: [textNode(text)] };
}

const VALID_DOC = {
  type: "doc",
  content: [
    paragraph(textNode(LEAD_45_WORDS)),
    heading(2, "Trà sữa mùa đông"),
    paragraph(
      textNode("Có khoảng "),
      textNode("12 quán mở cửa muộn", "/bai-viet/thoi-quen-uong-tra"),
      textNode(" quanh "),
      textNode("chuyên mục công nghệ", "/chu-de/cong-nghe"),
      textNode(", xem thêm "),
      textNode("mẹo chọn quán", "/bai-viet/meo-chon-quan/"),
      textNode(" và "),
      textNode("một trang ngoài", "https://example.com/nguon"),
      textNode("."),
    ),
    heading(3, "Mẹo chọn quán"),
    { type: "blockquote", content: [paragraph(textNode("“Uống ấm là ngon nhất.”"))] },
    {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [{ type: "tableCell", content: [paragraph(textNode("Loại trà"))] }],
        },
      ],
    },
    { type: "callout", attrs: { tone: "note" }, content: [paragraph(textNode("Ghi chú nhỏ."))] },
    paragraph(textNode("Đăng ký ", "/ban-tin"), textNode(" nhận bản tin mỗi tuần.")),
  ],
};

function makeValidInput(overrides: Partial<SeoEvaluationInput> = {}): SeoEvaluationInput {
  return {
    title: "Trà sữa mùa đông Hà Nội",
    dek: "Gợi ý quán và topping cho mùa lạnh.",
    excerpt: "Trích đoạn bài viết.",
    slug: "tra-sua-mua-dong-ha-noi",
    seoTitle: "",
    seoDescription: VALID_DESCRIPTION,
    focusKeyword: "trà sữa mùa đông",
    secondaryKeywords: ["hà nội"],
    canonicalUrl: "",
    noindex: false,
    articleType: "explainer",
    keyTakeaways: [
      "Chọn quán có nguyên liệu tươi.",
      "Topping ít ngọt dễ uống hơn.",
      "Giữ ấm khi mang đi.",
    ],
    sources: [
      {
        title: "Báo A",
        url: "https://example.com/a",
        publisher: "Báo A",
        accessedAt: "2026-12-20",
      },
      { title: "Tạp chí B", url: "https://example.org/b", accessedAt: "2026-12-21" },
    ],
    faq: [{ question: "Trà sữa mùa đông uống nóng hay lạnh?", answer: "Uống nóng là phổ biến nhất." }],
    cover: { url: "https://cdn.example.com/cover.webp", altText: "Ảnh bìa trà sữa mùa đông" },
    og: { url: "https://cdn.example.com/og.webp", altText: "Ảnh OG trà sữa mùa đông" },
    authorName: "Nguyễn An",
    authorBio: "Phóng viên ẩm thực.",
    updatedAtIso: "2026-12-22T10:14:18+07:00",
    categorySlug: CATEGORY_SLUG,
    contentJson: VALID_DOC,
    ...overrides,
  };
}

function itemOf(result: ReturnType<typeof evaluateSeoChecklist>, id: string) {
  const item = result.items.find((entry) => entry.id === id);
  if (!item) throw new Error(`missing checklist item ${id}`);
  return item;
}

describe("normalizeArticleType & nhãn dạng bài (P3-06)", () => {
  it("giữ đúng 6 dạng bài, giá trị lạ rơi về explainer", () => {
    expect(SEO_ARTICLE_TYPE_KEYS).toEqual([
      "news",
      "explainer",
      "feature",
      "opinion",
      "radar",
      "evergreen",
    ]);
    for (const key of SEO_ARTICLE_TYPE_KEYS) {
      expect(normalizeArticleType(key)).toBe(key);
      expect(SEO_ARTICLE_TYPE_LABELS[key].length).toBeGreaterThan(0);
    }
    for (const junk of ["bogus", "", null, undefined, 42, {}, []]) {
      expect(normalizeArticleType(junk)).toBe("explainer");
    }
  });
});

describe("analyzeSeoContent — duyệt Tiptap JSON an toàn", () => {
  it("JSON rác không ném lỗi, trả số liệu rỗng", () => {
    for (const junk of [null, undefined, "doc", 42, [], {}, { type: "doc", content: "x" }]) {
      const result = analyzeSeoContent(junk, CATEGORY_SLUG);
      expect(result.wordCount).toBe(0);
      expect(result.firstParagraphText).toBe("");
      expect(result.firstParagraphWords).toBe(0);
      expect(result.headingLevels).toEqual([]);
      expect(result.hasSkippedHeading).toBe(false);
      expect(result.internalLinks).toEqual([]);
      expect(result.categoryLinks).toEqual([]);
      expect(result.hasTable).toBe(false);
      expect(result.blockquoteCount).toBe(0);
      expect(result.calloutCount).toBe(0);
      expect(result.hasNumbers).toBe(false);
      expect(result.ctaCount).toBe(0);
      expect(result.containsPlaceholder).toBe(false);
      expect(result.allText).toBe("");
    }
  });

  it("đếm từ, đoạn mở đầu, heading, link nội bộ/chuyên mục, bảng, trích dẫn, callout, CTA", () => {
    const result = analyzeSeoContent(VALID_DOC, CATEGORY_SLUG);
    expect(result.firstParagraphText).toBe(LEAD_45_WORDS);
    expect(result.firstParagraphWords).toBe(45);
    expect(result.wordCount).toBeGreaterThan(result.firstParagraphWords);
    expect(result.h2Count).toBe(1);
    expect(result.h3Count).toBe(1);
    expect(result.h4Count).toBe(0);
    expect(result.headingLevels).toEqual([2, 3]);
    expect(result.hasSkippedHeading).toBe(false);
    // 4 link nội bộ (đã bỏ dấu / cuối, bỏ link ngoài)
    expect([...result.internalLinks].sort()).toEqual([
      "/bai-viet/meo-chon-quan",
      "/bai-viet/thoi-quen-uong-tra",
      "/ban-tin",
      "/chu-de/cong-nghe",
    ]);
    expect(result.categoryLinks).toEqual(["/chu-de/cong-nghe"]);
    expect(result.hasTable).toBe(true);
    expect(result.blockquoteCount).toBe(1);
    expect(result.calloutCount).toBe(1);
    expect(result.hasNumbers).toBe(true);
    expect(result.ctaCount).toBe(1);
    expect(result.containsPlaceholder).toBe(false);
    expect(result.allText).toContain("12 quán mở cửa muộn");
  });

  it("chỉ nhận link chuyên mục khớp categorySlug (hoặc /chu-de khi chưa có slug)", () => {
    const doc = {
      type: "doc",
      content: [
        paragraph(
          textNode("a", "/chu-de/van-hoa-nghe-thuat/"),
          textNode("b", "/chu-de/cong-nghe"),
          textNode("c", "/chu-de/cong-nghe/trang/2"),
          textNode("d", "/chu-de"),
          textNode("e", "/chu-de-khac"),
          textNode("f", "/bai-viet/cong-nghe"),
        ),
      ],
    };
    expect(analyzeSeoContent(doc, "cong-nghe").categoryLinks).toEqual([
      "/chu-de/cong-nghe",
      "/chu-de/cong-nghe/trang/2",
      "/chu-de",
    ]);
    expect(analyzeSeoContent(doc, "").categoryLinks).toEqual([
      "/chu-de/van-hoa-nghe-thuat",
      "/chu-de/cong-nghe",
      "/chu-de/cong-nghe/trang/2",
      "/chu-de",
    ]);
  });

  it("phát hiện nhảy cấp heading, H1 trong nội dung và CTA /ban-tin, /dang-ky, /lien-he", () => {
    const skipped = {
      type: "doc",
      content: [heading(2, "Mục lớn"), heading(4, "Nhảy cấp")],
    };
    expect(analyzeSeoContent(skipped).hasSkippedHeading).toBe(true);

    const startsDeep = { type: "doc", content: [heading(3, "Bắt đầu H3")] };
    expect(analyzeSeoContent(startsDeep).hasSkippedHeading).toBe(true);

    const sequential = {
      type: "doc",
      content: [heading(2, "Hai"), heading(3, "Ba"), heading(4, "Bốn")],
    };
    expect(analyzeSeoContent(sequential).hasSkippedHeading).toBe(false);

    const h1 = { type: "doc", content: [heading(1, "Tiêu đề phụ")] };
    expect(analyzeSeoContent(h1).headingLevels).toEqual([1]);

    const ctas = {
      type: "doc",
      content: [
        paragraph(
          textNode("x", "/ban-tin"),
          textNode("y", "/dang-ky/"),
          textNode("z", "/lien-he?from=bai"),
          textNode("t", "/bai-viet/khac"),
        ),
      ],
    };
    expect(analyzeSeoContent(ctas).ctaCount).toBe(3);
  });

  it("phát hiện [CẦN KIỂM CHỨNG] không phân biệt hoa thường/khoảng trắng thừa", () => {
    const doc = {
      type: "doc",
      content: [
        paragraph(textNode("Số liệu [cần kiểm chứng] và ")),
        paragraph(textNode("[ CẦN   KIỂM CHỨNG ]")),
      ],
    };
    expect(analyzeSeoContent(doc).containsPlaceholder).toBe(true);
    expect(analyzeSeoContent({ type: "doc", content: [paragraph(textNode("Sạch sẽ."))] }).containsPlaceholder).toBe(
      false,
    );
  });

  it("link mark rỗng, href # và mark lạ không làm lỗi hay bị tính là internal link", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "hash", marks: [{ type: "link", attrs: { href: "#muc-1" } }] },
            { type: "text", text: "empty", marks: [{ type: "link", attrs: { href: "  " } }] },
            { type: "text", text: "bad", marks: [{ type: "link", attrs: { href: 42 } }] },
            { type: "text", text: "bold", marks: [{ type: "bold" }, null, "x"] },
          ],
        },
      ],
    };
    const result = analyzeSeoContent(doc);
    expect(result.internalLinks).toEqual([]);
    expect(result.calloutCount).toBe(0);
  });
});

describe("evaluateSeoChecklist — checklist HARD/SOFT, điểm sẵn sàng (docs/04 §4.3–4.4)", () => {
  it("bài đầy đủ đạt: không có mục chặn, publishReady, điểm tối đa, 2 mục tự kiểm tra không chặn", () => {
    const evaluation = evaluateSeoChecklist(makeValidInput());
    expect(evaluation.publishReady).toBe(true);
    expect(evaluation.blocking).toEqual([]);
    expect(evaluation.hardTotal).toBe(12);
    expect(evaluation.softTotal).toBe(6);
    expect(evaluation.hard).toHaveLength(13);
    expect(evaluation.soft).toHaveLength(7);
    expect(evaluation.items).toHaveLength(20);
    expect(evaluation.hardPassed).toBe(12);
    expect(evaluation.softPassed).toBe(6);
    expect(evaluation.score).toBe(100);
    expect(evaluation.warnings.map((item) => item.id).sort()).toEqual(["backlink", "duplicate-intent"]);
    for (const manualId of ["duplicate-intent", "backlink"]) {
      const item = itemOf(evaluation, manualId);
      expect(item.manual).toBe(true);
      expect(item.status).toBe("warn");
      expect(item.blocking).toBe(false);
    }
    expect(evaluation.items.filter((item) => item.blocking)).toEqual([]);
    expect(evaluation.content.firstParagraphWords).toBe(45);
    expect(evaluation.soft.find((item) => item.id === "faq")?.detail).toContain("1 câu hỏi");
    expect(evaluation.soft.find((item) => item.id === "reading-toc")?.status).toBe("pass");
    expect(evaluation.soft.find((item) => item.id === "cta")?.detail).toContain("1 CTA");
  });

  it("bài trống/thiếu dữ liệu như seed mẫu: HARD fail rõ lý do, chặn xuất bản", () => {
    const evaluation = evaluateSeoChecklist({
      title: "",
      dek: "",
      excerpt: "",
      slug: "slug sai!",
      seoTitle: "",
      seoDescription: "",
      focusKeyword: "",
      secondaryKeywords: [],
      canonicalUrl: "",
      noindex: true,
      articleType: "explainer",
      keyTakeaways: [],
      sources: [],
      faq: [],
      cover: null,
      og: null,
      authorName: null,
      authorBio: "",
      updatedAtIso: "",
      categorySlug: CATEGORY_SLUG,
      contentJson: { type: "doc", content: [paragraph(textNode("Bài [CẦN KIỂM CHỨNG]."))] },
    });
    expect(evaluation.publishReady).toBe(false);
    const blockingIds = evaluation.blocking.map((item) => item.id);
    for (const id of [
      "lead",
      "title",
      "meta",
      "slug",
      "takeaways",
      "internal-links",
      "sources",
      "media",
      "author",
      "verification",
      "technical",
    ]) {
      expect(blockingIds, id).toContain(id);
    }
    expect(blockingIds).not.toContain("duplicate-intent");
    expect(evaluation.score).toBe(
      Math.round(
        (evaluation.hardPassed / evaluation.hardTotal) * 80 +
          (evaluation.softPassed / evaluation.softTotal) * 20,
      ),
    );
    expect(evaluation.score).toBe(13);
    expect(itemOf(evaluation, "lead").detail).toContain("Đoạn mở đầu có 4 từ");
    expect(itemOf(evaluation, "title").detail).toContain("Chưa có tiêu đề");
    expect(itemOf(evaluation, "meta").detail).toContain("Chưa viết meta description");
    expect(itemOf(evaluation, "slug").detail).toContain("Slug chưa hợp lệ");
    expect(itemOf(evaluation, "takeaways").detail).toContain("hiện có 0");
    expect(itemOf(evaluation, "internal-links").detail).toContain("cần ít nhất 3 internal link");
    expect(itemOf(evaluation, "internal-links").detail).toContain("/chu-de/cong-nghe");
    expect(itemOf(evaluation, "sources").detail).toContain("0/2");
    expect(itemOf(evaluation, "media").detail).toContain("chưa chọn ảnh bìa");
    expect(itemOf(evaluation, "media").detail).toContain("chưa chọn ảnh OG");
    expect(itemOf(evaluation, "author").detail).toContain("thiếu tên tác giả");
    expect(itemOf(evaluation, "author").detail).toContain("tác giả chưa có bio");
    expect(itemOf(evaluation, "author").detail).toContain("thiếu ngày cập nhật");
    expect(itemOf(evaluation, "verification").detail).toContain("[CẦN KIỂM CHỨNG]");
    expect(itemOf(evaluation, "technical").detail).toContain("noindex");
    expect(itemOf(evaluation, "technical").detail).toContain("slug chưa hợp lệ");
    for (const item of evaluation.blocking) {
      expect(item.group).toBe("hard");
      expect(item.status).toBe("fail");
      expect(item.manual).toBe(false);
      expect(item.label.length).toBeGreaterThan(0);
    }
  });

  describe("HARD — tiêu đề", () => {
    it("chấp nhận ≤ 65 ký tự, cảnh báo khi > 60 nhưng không chặn", () => {
      const at60 = "a".repeat(SEO_TITLE_IDEAL_MAX);
      const pass60 = evaluateSeoChecklist(
        makeValidInput({ title: at60, focusKeyword: "aa" }),
      );
      expect(itemOf(pass60, "title").status).toBe("pass");
      expect(itemOf(pass60, "title").detail).not.toContain("nên rút gọn");

      const between = `Trà sữa mùa đông ${"a".repeat(SEO_TITLE_MAX)}`.slice(0, SEO_TITLE_MAX);
      expect(between.length).toBeGreaterThan(SEO_TITLE_IDEAL_MAX);
      const pass65 = evaluateSeoChecklist(
        makeValidInput({ title: between, focusKeyword: "trà sữa mùa đông" }),
      );
      expect(itemOf(pass65, "title").status).toBe("pass");
      expect(itemOf(pass65, "title").detail).toContain("nên rút gọn");

      const tooLong = evaluateSeoChecklist(
        makeValidInput({ title: `${"a".repeat(SEO_TITLE_MAX)} trà sữa mùa đông`, focusKeyword: "trà sữa" }),
      );
      expect(itemOf(tooLong, "title").status).toBe("fail");
      expect(itemOf(tooLong, "title").detail).toContain(`vượt giới hạn ${SEO_TITLE_MAX}`);
      expect(tooLong.blocking.map((item) => item.id)).toContain("title");
    });

    it("bắt buộc từ khóa chính có mặt (bỏ dấu vẫn khớp) và chặn giật tít", () => {
      const missingKeyword = evaluateSeoChecklist(
        makeValidInput({ title: "Trà sữa mùa đông Hà Nội", focusKeyword: "cà phê muối" }),
      );
      expect(itemOf(missingKeyword, "title").status).toBe("fail");
      expect(itemOf(missingKeyword, "title").detail).toContain("chưa chứa từ khóa chính");

      const noDiacritics = evaluateSeoChecklist(
        makeValidInput({ title: "Tra sua mua dong Ha Noi", focusKeyword: "trà sữa mùa đông" }),
      );
      expect(itemOf(noDiacritics, "title").status).toBe("pass");

      const noKeyword = evaluateSeoChecklist(makeValidInput({ focusKeyword: "  " }));
      expect(itemOf(noKeyword, "title").status).toBe("fail");
      expect(itemOf(noKeyword, "title").detail).toContain("Chưa nhập từ khóa chính");

      const clickbait = evaluateSeoChecklist(
        makeValidInput({
          title: "Bạn sẽ không tin: trà sữa mùa đông Hà Nội",
          focusKeyword: "trà sữa mùa đông",
        }),
      );
      expect(itemOf(clickbait, "title").status).toBe("fail");
      expect(itemOf(clickbait, "title").detail).toContain("giật tít");
    });

    it("dùng tiêu đề SEO thay tiêu đề bài khi có, cả hai rỗng thì fail", () => {
      const withSeoTitle = evaluateSeoChecklist(
        makeValidInput({ seoTitle: "Trà sữa mùa đông ngon nhất Hà Nội", title: "Tiêu đề khác" }),
      );
      expect(itemOf(withSeoTitle, "title").status).toBe("pass");
      expect(itemOf(withSeoTitle, "title").detail).toContain("từ khóa chính");
      expect(itemOf(withSeoTitle, "title").detail).toContain("trà sữa mùa đông");

      const bothEmpty = evaluateSeoChecklist(makeValidInput({ title: "  ", seoTitle: "  " }));
      expect(itemOf(bothEmpty, "title").status).toBe("fail");
    });
  });

  describe("HARD — meta description & đoạn mở đầu", () => {
    it("meta description chỉ đạt trong khoảng 140–160 ký tự", () => {
      expect(SEO_DESCRIPTION_MIN).toBe(140);
      expect(SEO_DESCRIPTION_MAX).toBe(160);
      for (const [length, status] of [
        [139, "fail"],
        [140, "pass"],
        [160, "pass"],
        [161, "fail"],
        [0, "fail"],
      ] as const) {
        const evaluation = evaluateSeoChecklist(
          makeValidInput({ seoDescription: "x".repeat(length) }),
        );
        expect(itemOf(evaluation, "meta").status, String(length)).toBe(status);
      }
      expect(
        itemOf(evaluateSeoChecklist(makeValidInput({ seoDescription: "x".repeat(139) })), "meta").detail,
      ).toContain("139 ký tự");
    });

    it("đoạn mở đầu phải 40–60 từ; 39/61 từ fail, 40/60 từ pass", () => {
      expect(SEO_LEAD_MIN_WORDS).toBe(40);
      expect(SEO_LEAD_MAX_WORDS).toBe(60);
      for (const [count, status] of [
        [39, "fail"],
        [40, "pass"],
        [60, "pass"],
        [61, "fail"],
      ] as const) {
        const words = Array.from({ length: count }, (_, index) => `từ${index}`).join(" ");
        const evaluation = evaluateSeoChecklist(
          makeValidInput({
            contentJson: { type: "doc", content: [paragraph(textNode(words))] },
          }),
        );
        expect(itemOf(evaluation, "lead").status, String(count)).toBe(status);
        expect(evaluation.content.firstParagraphWords).toBe(count);
      }
    });
  });

  describe("HARD — slug, heading, takeaways", () => {
    it("slug ASCII kebab-case mới hợp lệ", () => {
      for (const slug of ["tra-sua-mua-dong", "a", "bai-2-matcha"]) {
        expect(itemOf(evaluateSeoChecklist(makeValidInput({ slug })), "slug").status, slug).toBe(
          "pass",
        );
      }
      for (const slug of ["", "Trà-Sữa", "tra_sua", "tra--sua", "-tra", "tra-", "a".repeat(71)]) {
        expect(itemOf(evaluateSeoChecklist(makeValidInput({ slug })), "slug").status, slug).toBe(
          "fail",
        );
      }
    });

    it("heading: có H1 trong nội dung / nhảy cấp / bài dài thiếu H2 đều fail; bài dài đủ 3 H2 pass", () => {
      const withH1 = evaluateSeoChecklist(
        makeValidInput({
          contentJson: {
            type: "doc",
            content: [paragraph(textNode(LEAD_45_WORDS)), heading(1, "H1 phụ")],
          },
        }),
      );
      expect(itemOf(withH1, "headings").status).toBe("fail");
      expect(itemOf(withH1, "headings").detail).toContain("thêm H1");

      const skipped = evaluateSeoChecklist(
        makeValidInput({
          contentJson: {
            type: "doc",
            content: [paragraph(textNode(LEAD_45_WORDS)), heading(2, "Hai"), heading(4, "Bốn")],
          },
        }),
      );
      expect(itemOf(skipped, "headings").status).toBe("fail");
      expect(itemOf(skipped, "headings").detail).toContain("nhảy");

      const longWords = Array.from({ length: SEO_LONG_POST_WORDS + 5 }, (_, index) => `từ${index}`).join(" ");
      const longTwoH2 = evaluateSeoChecklist(
        makeValidInput({
          contentJson: {
            type: "doc",
            content: [
              paragraph(textNode(LEAD_45_WORDS)),
              paragraph(textNode(longWords)),
              heading(2, "Một"),
              heading(2, "Hai"),
            ],
          },
        }),
      );
      expect(itemOf(longTwoH2, "headings").status).toBe("fail");
      expect(itemOf(longTwoH2, "headings").detail).toContain(`cần ít nhất ${SEO_MIN_H2_FOR_LONG_POST} H2`);

      const longThreeH2 = evaluateSeoChecklist(
        makeValidInput({
          contentJson: {
            type: "doc",
            content: [
              paragraph(textNode(LEAD_45_WORDS)),
              paragraph(textNode(longWords)),
              heading(2, "Một"),
              heading(2, "Hai"),
              heading(2, "Ba"),
            ],
          },
        }),
      );
      expect(itemOf(longThreeH2, "headings").status).toBe("pass");
      expect(itemOf(longThreeH2, "headings").detail).toContain("3 H2");
    });

    it("key takeaways bắt buộc 3–5 với explainer/evergreen, không bắt buộc dạng khác", () => {
      expect(SEO_KEY_TAKEAWAYS_MIN).toBe(3);
      expect(SEO_KEY_TAKEAWAYS_MAX).toBe(5);
      for (const articleType of ["explainer", "evergreen"] as const) {
        for (const [count, status] of [
          [0, "fail"],
          [2, "fail"],
          [3, "pass"],
          [5, "pass"],
          [6, "fail"],
        ] as const) {
          const evaluation = evaluateSeoChecklist(
            makeValidInput({
              articleType,
              keyTakeaways: Array.from({ length: count }, (_, index) => `Ý ${index}`),
            }),
          );
          expect(itemOf(evaluation, "takeaways").status, `${articleType}:${count}`).toBe(status);
        }
      }
      for (const articleType of ["news", "feature", "opinion", "radar"] as const) {
        const evaluation = evaluateSeoChecklist(
          makeValidInput({ articleType, keyTakeaways: [] }),
        );
        expect(itemOf(evaluation, "takeaways").status, articleType).toBe("pass");
        expect(itemOf(evaluation, "takeaways").detail).toContain("Không bắt buộc");
      }
    });
  });

  describe("HARD — internal link, nguồn ngoài, media, tác giả", () => {
    function docWithLinks(hrefs: string[]) {
      return {
        type: "doc",
        content: [
          paragraph(textNode(LEAD_45_WORDS)),
          ...hrefs.map((href) => paragraph(textNode("link", href))),
        ],
      };
    }

    it("cần ≥ 3 internal link và ít nhất 1 link đúng chuyên mục", () => {
      expect(SEO_MIN_INTERNAL_LINKS).toBe(3);
      const twoLinks = evaluateSeoChecklist(
        makeValidInput({
          contentJson: docWithLinks(["/bai-viet/a", "/chu-de/cong-nghe"]),
        }),
      );
      expect(itemOf(twoLinks, "internal-links").status).toBe("fail");
      expect(itemOf(twoLinks, "internal-links").detail).toContain("hiện có 2");

      const noCategory = evaluateSeoChecklist(
        makeValidInput({
          contentJson: docWithLinks([
            "/bai-viet/a",
            "/bai-viet/b",
            "/bai-viet/c",
            "/chu-de/van-hoa-nghe-thuat",
          ]),
        }),
      );
      expect(itemOf(noCategory, "internal-links").status).toBe("fail");
      expect(itemOf(noCategory, "internal-links").detail).toContain("/chu-de/cong-nghe");

      // Link trùng chỉ tính một
      const duplicate = evaluateSeoChecklist(
        makeValidInput({
          contentJson: docWithLinks(["/bai-viet/a", "/bai-viet/a/", "/chu-de/cong-nghe"]),
        }),
      );
      expect(itemOf(duplicate, "internal-links").status).toBe("fail");

      const pass = evaluateSeoChecklist(
        makeValidInput({
          contentJson: docWithLinks(["/bai-viet/a", "/bai-viet/b", "/chu-de/cong-nghe"]),
        }),
      );
      expect(itemOf(pass, "internal-links").status).toBe("pass");
      expect(itemOf(pass, "internal-links").detail).toContain("3 internal link");
    });

    it("nguồn ngoài: cần ≥ 2 nguồn có URL http(s) + ngày truy cập hợp lệ; opinion không bắt buộc", () => {
      expect(SEO_MIN_SOURCES).toBe(2);
      const sourcesOf = (sources: SeoEvaluationInput["sources"]) =>
        itemOf(evaluateSeoChecklist(makeValidInput({ sources })), "sources");

      expect(
        sourcesOf([
          { title: "A", url: "https://example.com/a", accessedAt: "2026-12-20" },
          { title: "B", url: "http://example.org/b", accessedAt: "2026-12-21" },
        ]).status,
      ).toBe("pass");

      expect(
        sourcesOf([{ title: "A", url: "https://example.com/a", accessedAt: "2026-12-20" }]).status,
      ).toBe("fail");

      const invalidCases: SeoEvaluationInput["sources"][] = [
        [
          { title: "A", url: "https://example.com/a", accessedAt: "2026-12-20" },
          { title: "B", url: "ftp://example.org/b", accessedAt: "2026-12-21" },
        ],
        [
          { title: "A", url: "https://example.com/a", accessedAt: "2026-12-20" },
          { title: "B", url: "https://example.org/b", accessedAt: "2026-02-31" },
        ],
        [
          { title: "A", url: "https://example.com/a", accessedAt: "2026-12-20" },
          { title: "B", url: "https://example.org/b" },
        ],
        [
          { title: "A", url: "javascript:alert(1)", accessedAt: "2026-12-20" },
          { title: "B", url: "https://example.org/b", accessedAt: "2026-12-21" },
        ],
      ];
      for (const sources of invalidCases) {
        const item = sourcesOf(sources);
        expect(item.status, JSON.stringify(sources)).toBe("fail");
        expect(item.detail).toContain("1/2");
      }

      const opinion = evaluateSeoChecklist(makeValidInput({ articleType: "opinion", sources: [] }));
      expect(itemOf(opinion, "sources").status).toBe("pass");
      expect(itemOf(opinion, "sources").detail).toContain("Không bắt buộc");
    });

    it("media: cần cả ảnh bìa và OG có URL + alt text", () => {
      const cover = { url: "https://cdn.example.com/c.webp", altText: "Alt bìa" };
      const og = { url: "https://cdn.example.com/o.webp", altText: "Alt OG" };
      expect(itemOf(evaluateSeoChecklist(makeValidInput({ cover, og })), "media").status).toBe(
        "pass",
      );
      const cases: Array<[SeoEvaluationInput["cover"], SeoEvaluationInput["og"], string]> = [
        [null, og, "chưa chọn ảnh bìa"],
        [{ url: "  ", altText: "x" }, og, "chưa chọn ảnh bìa"],
        [{ url: cover.url, altText: " " }, og, "ảnh bìa chưa có alt"],
        [cover, null, "chưa chọn ảnh OG"],
        [cover, { url: "https://cdn.example.com/o.webp", altText: "" }, "ảnh OG chưa có alt"],
      ];
      for (const [c, o, needle] of cases) {
        const item = itemOf(evaluateSeoChecklist(makeValidInput({ cover: c, og: o })), "media");
        expect(item.status, needle).toBe("fail");
        expect(item.detail).toContain(needle);
      }
    });

    it("tác giả: cần tên, bio và ngày cập nhật", () => {
      expect(
        itemOf(
          evaluateSeoChecklist(makeValidInput({ authorName: null })),
          "author",
        ).detail,
      ).toContain("thiếu tên tác giả");
      expect(
        itemOf(evaluateSeoChecklist(makeValidInput({ authorBio: "  " })), "author").detail,
      ).toContain("tác giả chưa có bio");
      expect(
        itemOf(evaluateSeoChecklist(makeValidInput({ updatedAtIso: "" })), "author").detail,
      ).toContain("thiếu ngày cập nhật");
      expect(itemOf(evaluateSeoChecklist(makeValidInput()), "author").status).toBe("pass");
    });
  });

  describe("HARD — verification & technical", () => {
    it("quét [CẦN KIỂM CHỨNG] trong nội dung và mọi trường SEO", () => {
      const base = makeValidInput();
      expect(itemOf(evaluateSeoChecklist(base), "verification").status).toBe("pass");
      const variants: Partial<SeoEvaluationInput>[] = [
        {
          contentJson: {
            type: "doc",
            content: [paragraph(textNode(`${LEAD_45_WORDS} [CẦN KIỂM CHỨNG]`))],
          },
        },
        { seoTitle: "Tiêu đề trà sữa mùa đông [cần kiểm chứng]" },
        { seoDescription: `${VALID_DESCRIPTION} [Cần  kiểm chứng]` },
        { focusKeyword: "trà sữa mùa đông [CẦN KIỂM CHỨNG]" },
        { secondaryKeywords: ["hà nội", "[CẦN KIỂM CHỨNG]"] },
        { keyTakeaways: ["Ý một", "Ý hai", "Ý ba [CẦN KIỂM CHỨNG]"] },
        {
          sources: [
            ...base.sources,
            { title: "[CẦN KIỂM CHỨNG]", url: "https://example.net/c", accessedAt: "2026-12-20" },
          ],
        },
        {
          faq: [{ question: "Hỏi?", answer: "Đáp [CẦN KIỂM CHỨNG]" }],
        },
      ];
      for (const override of variants) {
        const item = itemOf(evaluateSeoChecklist(makeValidInput(override)), "verification");
        expect(item.status, JSON.stringify(override).slice(0, 90)).toBe("fail");
        expect(item.blocking).toBe(true);
      }
    });

    it("technical: canonical sạch, không noindex, slug hợp lệ khi không có canonical", () => {
      expect(
        itemOf(evaluateSeoChecklist(makeValidInput({ noindex: true })), "technical").status,
      ).toBe("fail");
      expect(
        itemOf(
          evaluateSeoChecklist(
            makeValidInput({ canonicalUrl: `${SITE}/bai-viet/tra-sua-mua-dong-ha-noi/?utm_source=fb` }),
          ),
          "technical",
        ).detail,
      ).toContain("làm sạch");
      expect(
        itemOf(
          evaluateSeoChecklist(makeValidInput({ canonicalUrl: "javascript:alert(1)" })),
          "technical",
        ).status,
      ).toBe("fail");
      const cleanAbsolute = itemOf(
        evaluateSeoChecklist(
          makeValidInput({ canonicalUrl: `${SITE}/bai-viet/tra-sua-mua-dong-ha-noi` }),
        ),
        "technical",
      );
      expect(cleanAbsolute.status).toBe("pass");
      expect(cleanAbsolute.detail).toContain(`${SITE}/bai-viet/tra-sua-mua-dong-ha-noi`);

      const cleanRelative = evaluateSeoChecklist(
        makeValidInput({ canonicalUrl: "/bai-viet/tra-sua-mua-dong-ha-noi" }),
      );
      expect(itemOf(cleanRelative, "technical").status).toBe("pass");

      // Không canonical + slug sai → fail; canonical hợp lệ thì URL mặc định không còn là vấn đề
      const badSlugNoCanonical = evaluateSeoChecklist(makeValidInput({ slug: "Sai Slug" }));
      expect(itemOf(badSlugNoCanonical, "technical").status).toBe("fail");
      const badSlugWithCanonical = evaluateSeoChecklist(
        makeValidInput({ slug: "Sai Slug", canonicalUrl: `${SITE}/bai-viet/khac` }),
      );
      expect(itemOf(badSlugWithCanonical, "technical").status).toBe("pass");
    });
  });

  describe("SOFT — cảnh báo không chặn xuất bản", () => {
    it("từ khóa phụ, nội dung phong phú, FAQ, trích dẫn, TOC, CTA, backlink", () => {
      const base = makeValidInput();
      const softOf = (overrides: Partial<SeoEvaluationInput>) =>
        evaluateSeoChecklist(makeValidInput(overrides)).soft;
      const pick = (overrides: Partial<SeoEvaluationInput>, id: string) => {
        const item = softOf(overrides).find((entry) => entry.id === id);
        if (!item) throw new Error(`missing soft ${id}`);
        return item;
      };

      // secondary-keywords
      expect(pick({ secondaryKeywords: [] }, "secondary-keywords").status).toBe("warn");
      expect(
        pick({ secondaryKeywords: ["ha noi", "khong-xuat-hien"] }, "secondary-keywords").status,
      ).toBe("pass");
      const unmatched = pick({ secondaryKeywords: ["cà phê muối"] }, "secondary-keywords");
      expect(unmatched.status).toBe("warn");
      expect(unmatched.detail).toContain("Chưa từ khóa phụ");

      // rich-content
      const noNumbersDoc = {
        type: "doc",
        content: [paragraph(textNode(LEAD_45_WORDS.replace("12", "mười hai")))],
      };
      expect(pick({ contentJson: noNumbersDoc }, "rich-content").status).toBe("warn");
      expect(pick({ contentJson: noNumbersDoc }, "rich-content").detail).toContain("Chưa có bảng");
      expect(pick({}, "rich-content").detail).toContain("bảng");

      // faq
      expect(pick({ faq: [] }, "faq").status).toBe("warn");
      expect(pick({ faq: [{ question: "Hỏi?", answer: "  " }] }, "faq").status).toBe("warn");
      expect(pick({}, "faq").status).toBe("pass");

      // expert-quote
      expect(
        pick({ contentJson: { type: "doc", content: [paragraph(textNode(LEAD_45_WORDS))] } }, "expert-quote")
          .status,
      ).toBe("warn");
      expect(pick({}, "expert-quote").status).toBe("pass");

      // reading-toc
      expect(
        pick({ contentJson: { type: "doc", content: [] } }, "reading-toc").status,
      ).toBe("warn");
      const longNoHeadings = Array.from({ length: SEO_TOC_WORDS + 10 }, (_, i) => `từ${i}`).join(" ");
      const tocMissing = pick(
        {
          contentJson: {
            type: "doc",
            content: [paragraph(textNode(LEAD_45_WORDS)), paragraph(textNode(longNoHeadings))],
          },
        },
        "reading-toc",
      );
      expect(tocMissing.status).toBe("warn");
      expect(tocMissing.detail).toContain(`> ${SEO_TOC_WORDS}`);
      const tocOk = pick(
        {
          contentJson: {
            type: "doc",
            content: [
              paragraph(textNode(LEAD_45_WORDS)),
              paragraph(textNode(longNoHeadings)),
              heading(2, "Một"),
              heading(2, "Hai"),
            ],
          },
        },
        "reading-toc",
      );
      expect(tocOk.status).toBe("pass");
      const shortOk = pick(
        { contentJson: { type: "doc", content: [paragraph(textNode(LEAD_45_WORDS))] } },
        "reading-toc",
      );
      expect(shortOk.status).toBe("pass");
      expect(shortOk.detail).toContain("phút đọc");

      // cta
      const threeCtAs = {
        type: "doc",
        content: [
          paragraph(textNode(LEAD_45_WORDS)),
          paragraph(textNode("a", "/ban-tin")),
          paragraph(textNode("b", "/dang-ky")),
          paragraph(textNode("c", "/lien-he")),
        ],
      };
      const ctaWarn = pick({ contentJson: threeCtAs }, "cta");
      expect(ctaWarn.status).toBe("warn");
      expect(ctaWarn.detail).toContain("3 CTA");
      expect(ctaWarn.blocking).toBe(false);
      expect(pick({}, "cta").status).toBe("pass");

      // backlink
      const backlink = pick({}, "backlink");
      expect(backlink.status).toBe("warn");
      expect(backlink.manual).toBe(true);
      expect(backlink.blocking).toBe(false);

      // Mọi mục SOFT không bao giờ chặn
      for (const item of evaluateSeoChecklist({ ...base, sources: [], faq: [], cover: null, og: null }).soft) {
        expect(item.blocking, item.id).toBe(false);
        expect(item.group).toBe("soft");
      }
    });

    it("điểm sẵn sàng = 80% HARD + 20% SOFT (bỏ mục tự kiểm tra), làm tròn", () => {
      const contentWithLinks = {
        type: "doc",
        content: [
          paragraph(textNode("Quá ngắn.")),
          paragraph(
            textNode("Miền Bắc mùa này có Hà Nội lạnh 12 độ, xem "),
            textNode("bài một", "/bai-viet/mot"),
            textNode(", "),
            textNode("bài hai", "/bai-viet/hai"),
            textNode(" và "),
            textNode("chuyên mục", "/chu-de/cong-nghe"),
            textNode("."),
          ),
        ],
      };
      const onlyLeadFail = evaluateSeoChecklist(
        makeValidInput({ contentJson: contentWithLinks }),
      );
      expect(onlyLeadFail.publishReady).toBe(false);
      expect(onlyLeadFail.hardPassed).toBe(11);
      expect(onlyLeadFail.hardTotal).toBe(12);
      expect(onlyLeadFail.softPassed).toBe(5);
      expect(onlyLeadFail.softTotal).toBe(6);
      expect(onlyLeadFail.score).toBe(Math.round((11 / 12) * 80 + (5 / 6) * 20));
      expect(onlyLeadFail.score).toBe(90);
      expect(onlyLeadFail.blocking.map((item) => item.id)).toEqual(["lead"]);
      expect(onlyLeadFail.warnings.map((item) => item.id).sort()).toEqual([
        "backlink",
        "duplicate-intent",
        "expert-quote",
      ]);
    });
  });
});

describe("buildSeoSerpPreview / buildSeoOgPreview — preview giống kết quả thật", () => {
  const serpBase = {
    title: "Trà sữa mùa đông Hà Nội",
    seoTitle: "",
    seoDescription: VALID_DESCRIPTION,
    dek: "Mô tả ngắn",
    excerpt: "Trích đoạn",
    slug: "tra-sua-mua-dong-ha-noi",
    canonicalUrl: "",
    siteUrl: SITE,
  };

  it("SERP: tiêu đề có hậu tố thương hiệu, độ dài tính trên tiêu đề hiệu lực, URL sạch", () => {
    const preview = buildSeoSerpPreview(serpBase);
    expect(preview.effectiveTitle).toBe("Trà sữa mùa đông Hà Nội");
    expect(preview.displayTitle).toBe("Trà sữa mùa đông Hà Nội | Matcha @ News");
    expect(preview.titleLength).toBe("Trà sữa mùa đông Hà Nội".length);
    expect(preview.description).toBe(VALID_DESCRIPTION);
    expect(preview.descriptionLength).toBe(VALID_DESCRIPTION.length);
    expect(preview.url).toBe(`${SITE}/bai-viet/tra-sua-mua-dong-ha-noi`);
    expect(preview.host).toBe("matchanews.example");
    expect(preview.breadcrumb).toBe("matchanews.example › bai-viet/tra-sua-mua-dong-ha-noi");
  });

  it("SERP: ưu tiên seoTitle, fallback tiêu đề → dek → excerpt → thông báo; siteUrl rỗng dùng placeholder", () => {
    const withSeoTitle = buildSeoSerpPreview({
      ...serpBase,
      seoTitle: "Tiêu đề SEO riêng",
      siteUrl: "",
    });
    expect(withSeoTitle.effectiveTitle).toBe("Tiêu đề SEO riêng");
    expect(withSeoTitle.url).toBe(`https://matchanews.example/bai-viet/tra-sua-mua-dong-ha-noi`);
    expect(withSeoTitle.host).toBe("matchanews.example");

    const noTitle = buildSeoSerpPreview({ ...serpBase, title: " ", seoTitle: "" });
    expect(noTitle.effectiveTitle).toBe("Chưa có tiêu đề");
    expect(noTitle.displayTitle).toBe("Chưa có tiêu đề | Matcha @ News");

    const noSeoDescription = buildSeoSerpPreview({ ...serpBase, seoDescription: "  " });
    expect(noSeoDescription.description).toBe("Mô tả ngắn");
    expect(noSeoDescription.descriptionLength).toBe(0);
    expect(buildSeoSerpPreview({ ...serpBase, seoDescription: "", dek: "", excerpt: "Trích đoạn" }).description).toBe(
      "Trích đoạn",
    );
    expect(
      buildSeoSerpPreview({ ...serpBase, seoDescription: "", dek: "", excerpt: "" }).description,
    ).toContain("Chưa có meta description");
  });

  it("SERP: canonical tương đối/tuyệt đối được làm sạch tracking, slug sai dùng bai-viet", () => {
    const absolute = buildSeoSerpPreview({
      ...serpBase,
      canonicalUrl: `${SITE}/bai-viet/khac/?utm_source=fb&page=2#x`,
    });
    expect(absolute.url).toBe(`${SITE}/bai-viet/khac?page=2`);
    expect(absolute.host).toBe("matchanews.example");
    expect(absolute.breadcrumb).toBe("matchanews.example › bai-viet/khac?page=2");

    const relative = buildSeoSerpPreview({
      ...serpBase,
      canonicalUrl: "/chu-de/cong-nghe/",
      siteUrl: `${SITE}/`,
    });
    expect(relative.url).toBe(`${SITE}/chu-de/cong-nghe`);

    const invalidCanonical = buildSeoSerpPreview({
      ...serpBase,
      canonicalUrl: "javascript:alert(1)",
      slug: "Slug Sai",
    });
    expect(invalidCanonical.url).toBe(`${SITE}/bai-viet/bai-viet`);
    expect(invalidCanonical.breadcrumb).toBe("matchanews.example › bai-viet/bai-viet");

    const withPort = buildSeoSerpPreview({ ...serpBase, siteUrl: "http://localhost:3000/" });
    expect(withPort.url).toBe("http://localhost:3000/bai-viet/tra-sua-mua-dong-ha-noi");
    expect(withPort.host).toBe("localhost:3000");
  });

  it("OG: dùng ảnh OG đã chọn nếu hợp lệ, ngược lại ảnh động kèm phiên bản nội dung", () => {
    const ogBase = {
      title: serpBase.title,
      seoTitle: serpBase.seoTitle,
      seoDescription: serpBase.seoDescription,
      dek: serpBase.dek,
      excerpt: serpBase.excerpt,
      slug: serpBase.slug,
      canonicalUrl: "",
      siteUrl: SITE,
      contentVersion: 4,
      og: null,
    };
    const dynamic = buildSeoOgPreview(ogBase);
    expect(dynamic).toMatchObject({
      title: "Trà sữa mùa đông Hà Nội",
      description: VALID_DESCRIPTION,
      imageUrl: "/api/og/bai-viet/tra-sua-mua-dong-ha-noi?v=4",
      imageAlt: "Trà sữa mùa đông Hà Nội",
      url: `${SITE}/bai-viet/tra-sua-mua-dong-ha-noi`,
      siteName: "Matcha @ News",
      widerThanTall: true,
    });

    const custom = buildSeoOgPreview({
      ...ogBase,
      og: { url: "https://cdn.example.com/og.webp", altText: "Ảnh OG riêng" },
    });
    expect(custom.imageUrl).toBe("https://cdn.example.com/og.webp");
    expect(custom.imageAlt).toBe("Ảnh OG riêng");

    const unsafeOg = buildSeoOgPreview({
      ...ogBase,
      og: { url: "javascript:alert(1)", altText: "  " },
    });
    expect(unsafeOg.imageUrl).toBe("/api/og/bai-viet/tra-sua-mua-dong-ha-noi?v=4");
    expect(unsafeOg.imageAlt).toBe("Trà sữa mùa đông Hà Nội");

    const relativeOg = buildSeoOgPreview({
      ...ogBase,
      og: { url: "/illustrations/cover-ai.svg", altText: "Ảnh nội bộ" },
    });
    expect(relativeOg.imageUrl).toBe("/illustrations/cover-ai.svg");
    expect(relativeOg.imageAlt).toBe("Ảnh nội bộ");

    const externalOg = buildSeoOgPreview({
      ...ogBase,
      og: {
        url: "https://cdn.example.com/og.webp?utm_source=studio",
        altText: "Ảnh OG ngoài",
      },
    });
    expect(externalOg.imageUrl).toBe("https://cdn.example.com/og.webp?utm_source=studio");

    for (const [contentVersion, expected] of [
      [0, "/api/og/bai-viet/tra-sua-mua-dong-ha-noi?v=1"],
      [-5, "/api/og/bai-viet/tra-sua-mua-dong-ha-noi?v=1"],
      [3.9, "/api/og/bai-viet/tra-sua-mua-dong-ha-noi?v=3"],
      [Number.NaN, "/api/og/bai-viet/tra-sua-mua-dong-ha-noi?v=1"],
      [Number.POSITIVE_INFINITY, "/api/og/bai-viet/tra-sua-mua-dong-ha-noi?v=1"],
    ] as const) {
      expect(buildSeoOgPreview({ ...ogBase, contentVersion }).imageUrl, String(contentVersion)).toBe(
        expected,
      );
    }

    const invalidSlug = buildSeoOgPreview({ ...ogBase, slug: "Slug Sai", contentVersion: 2 });
    expect(invalidSlug.imageUrl).toBe("/api/og/bai-viet/bai-viet?v=2");
  });
});

describe("parseKeywordList / parseTakeawayList", () => {
  it("tách từ khóa phụ theo phẩy/xuống dòng/chấm phẩy, trim, gộp khoảng trắng, bỏ trùng không phân biệt hoa thường, tối đa 10", () => {
    expect(parseKeywordList("Trà sữa,  Hà   Nội\nmatcha; trà SỮA\n\n")).toEqual([
      "Trà sữa",
      "Hà Nội",
      "matcha",
    ]);
    expect(parseKeywordList("a,b,c,d,e,f,g,h,i,j,k,l")).toHaveLength(SEO_SECONDARY_KEYWORDS_MAX);
    expect(parseKeywordList("a,b,c,d,e,f,g,h,i,j,k,l")[9]).toBe("j");
    expect(parseKeywordList("")).toEqual([]);
    expect(parseKeywordList(" , ; \n ")).toEqual([]);
    expect(parseKeywordList(null as unknown as string)).toEqual([]);
  });

  it("tách key takeaways theo dòng, bỏ ký hiệu đầu dòng, bỏ dòng trống, tối đa 5", () => {
    expect(parseTakeawayList("• Ý một\n- Ý hai\r\n  * Ý ba  \n\n")).toEqual([
      "Ý một",
      "Ý hai",
      "Ý ba",
    ]);
    expect(parseTakeawayList("1\n2\n3\n4\n5\n6")).toEqual(["1", "2", "3", "4", "5"]);
    expect(parseTakeawayList("")).toEqual([]);
    expect(parseTakeawayList(undefined as unknown as string)).toEqual([]);
  });
});
