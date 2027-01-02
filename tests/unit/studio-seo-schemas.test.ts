import { describe, expect, it } from "vitest";
import {
  parseStudioSeoInput,
  type ParseStudioSeoInputResult,
} from "@/features/studio/seo-schemas";

const POST_ID = "22222222-2222-4222-8222-222222222222";
const COVER_ID = "33333333-3333-4333-8333-333333333333";
const OG_ID = "44444444-4444-4444-8444-444444444444";

function makeInput(overrides: Record<string, unknown> = {}) {
  return {
    postId: POST_ID,
    slug: "tra-sua-mua-dong-ha-noi",
    seoTitle: "  Trà sữa mùa đông Hà Nội  ",
    seoDescription:
      "Trà sữa mùa đông ở Hà Nội được nhiều bạn trẻ yêu thích bởi vị ấm, dễ uống. Dưới đây là kinh nghiệm chọn quán ngon, topping phù hợp và cách giữ ấm khi dạo phố.",
    focusKeyword: "  trà sữa mùa đông  ",
    secondaryKeywords: ["  Hà Nội  ", "hà nội", "  mùa lạnh  ", "MÙA LẠNH"],
    articleType: "explainer",
    keyTakeaways: ["  Chọn quán đông khách.  ", "  Uống nóng ngon hơn.  ", "  Giữ ấm khi đi.  "],
    sources: [
      {
        title: "  Báo A  ",
        url: "  https://example.com/a  ",
        publisher: "  Báo A  ",
        accessedAt: "  2026-12-20  ",
      },
    ],
    faq: [{ question: "  Uống nóng hay lạnh?  ", answer: "  Uống nóng là phổ biến.  " }],
    canonicalUrl: "  https://matchanews.example/bai-viet/tra-sua-mua-dong-ha-noi/?utm_source=fb&fbclid=1#top  ",
    noindex: false,
    coverMediaId: `  ${COVER_ID}  `,
    ogMediaId: OG_ID,
    scheduledForLocal: "2026-12-25T09:30",
    ...overrides,
  };
}

function expectError(
  result: ParseStudioSeoInputResult,
): asserts result is Extract<ParseStudioSeoInputResult, { ok: false }> {
  expect(result.ok).toBe(false);
}

function expectSuccess(
  result: ParseStudioSeoInputResult,
): asserts result is Extract<ParseStudioSeoInputResult, { ok: true }> {
  expect(result.ok).toBe(true);
}

describe("parseStudioSeoInput — Zod strict cho payload SEO panel (P3-06)", () => {
  it("payload hợp lệ: trim, dedupe từ khóa phụ không phân biệt hoa thường, làm sạch canonical", () => {
    const parsed = parseStudioSeoInput(makeInput());
    expectSuccess(parsed);
    expect(parsed.value).toEqual({
      postId: POST_ID,
      slug: "tra-sua-mua-dong-ha-noi",
      seoTitle: "Trà sữa mùa đông Hà Nội",
      seoDescription:
        "Trà sữa mùa đông ở Hà Nội được nhiều bạn trẻ yêu thích bởi vị ấm, dễ uống. Dưới đây là kinh nghiệm chọn quán ngon, topping phù hợp và cách giữ ấm khi dạo phố.",
      focusKeyword: "trà sữa mùa đông",
      secondaryKeywords: ["Hà Nội", "mùa lạnh"],
      articleType: "explainer",
      keyTakeaways: [
        "Chọn quán đông khách.",
        "Uống nóng ngon hơn.",
        "Giữ ấm khi đi.",
      ],
      sources: [
        {
          title: "Báo A",
          url: "https://example.com/a",
          publisher: "Báo A",
          accessedAt: "2026-12-20",
        },
      ],
      faq: [{ question: "Uống nóng hay lạnh?", answer: "Uống nóng là phổ biến." }],
      canonicalUrl: "https://matchanews.example/bai-viet/tra-sua-mua-dong-ha-noi",
      noindex: false,
      coverMediaId: COVER_ID,
      ogMediaId: OG_ID,
      scheduledForLocal: "2026-12-25T09:30",
    });
  });

  it("chấp nhận canonical rỗng/đường dẫn nội bộ, media rỗng, lịch rỗng, 6 dạng bài", () => {
    for (const articleType of ["news", "explainer", "feature", "opinion", "radar", "evergreen"]) {
      const canonicalRelative = parseStudioSeoInput(
        makeInput({
          canonicalUrl: "  /bai-viet/khac/?utm_medium=social ",
          coverMediaId: "",
          ogMediaId: "   ",
          scheduledForLocal: "",
          articleType,
        }),
      );
      expectSuccess(canonicalRelative);
      expect(canonicalRelative.value.articleType).toBe(articleType);
      expect(canonicalRelative.value.canonicalUrl).toBe("/bai-viet/khac");
      expect(canonicalRelative.value.coverMediaId).toBe("");
      expect(canonicalRelative.value.ogMediaId).toBe("");
      expect(canonicalRelative.value.scheduledForLocal).toBe("");
    }

    const emptyCanonical = parseStudioSeoInput(makeInput({ canonicalUrl: "  " }));
    expectSuccess(emptyCanonical);
    expect(emptyCanonical.value.canonicalUrl).toBe("");
  });

  it("lọc bỏ dòng nguồn/FAQ hoàn toàn trống, giữ dòng nhập một phần", () => {
    const parsed = parseStudioSeoInput(
      makeInput({
        sources: [
          { title: "", url: "", publisher: "", accessedAt: "" },
          { title: "  ", url: "  ", publisher: " ", accessedAt: "" },
          { title: "Chỉ tên", url: "", publisher: "", accessedAt: "" },
          { title: "", url: "https://example.com/b", publisher: "", accessedAt: "2026-12-21" },
        ],
        faq: [
          { question: "", answer: "" },
          { question: "  ", answer: "  " },
        ],
      }),
    );
    expectSuccess(parsed);
    expect(parsed.value.sources).toEqual([
      { title: "Chỉ tên", url: "", publisher: "", accessedAt: "" },
      { title: "", url: "https://example.com/b", publisher: "", accessedAt: "2026-12-21" },
    ]);
    expect(parsed.value.faq).toEqual([]);
  });

  it("từ chối payload không phải object hoặc kèm trường quyền/nội dung lạ (strict)", () => {
    for (const invalid of [null, undefined, "string", 42, true, [], ["x"]]) {
      const result = parseStudioSeoInput(invalid);
      expectError(result);
      expect(result.message).toBe("Dữ liệu SEO không hợp lệ.");
      expect(result.fieldErrors).toBeUndefined();
    }

    const forbiddenExtras: Record<string, unknown> = {
      status: "published",
      authorId: "u-khac",
      contentJson: { type: "doc", content: [] },
      contentVersion: 9,
      title: "Tiêu đề lạ",
      publishedAt: "2026-01-01T00:00:00Z",
      visibility: "private",
      role: "admin",
      contentHtml: "<p>x</p>",
    };
    for (const [key, value] of Object.entries(forbiddenExtras)) {
      const result = parseStudioSeoInput(makeInput({ [key]: value }));
      expectError(result);
      expect(result.message, key).toBe("Dữ liệu SEO không hợp lệ.");
      expect(result.fieldErrors, key).toBeUndefined();
    }
  });

  it("postId phải đúng UUID (lỗi phía máy chủ, không lộ ô nhập trên UI)", () => {
    for (const postId of ["", "  ", "post-1", "22222222222242228222222222222222", 42, null]) {
      const result = parseStudioSeoInput(makeInput({ postId }));
      expectError(result);
      expect(result.fieldErrors, String(postId)).toBeUndefined();
      expect(result.message).toBe("Dữ liệu SEO không hợp lệ.");
    }
  });

  it("slug: chấp nhận kebab-case thường, từ chối slug sai/ quá dài", () => {
    for (const slug of ["a", "tra-sua-mua-dong", "bai-2-matcha"]) {
      expect(parseStudioSeoInput(makeInput({ slug: `  ${slug}  ` })).ok, slug).toBe(true);
    }
    for (const slug of [
      "",
      "   ",
      "Trà-Sữa",
      "Tra_Sua",
      "tra--sua",
      "-tra",
      "tra-",
      "tra sua",
      "a".repeat(71),
    ]) {
      const result = parseStudioSeoInput(makeInput({ slug }));
      expectError(result);
      expect(result.fieldErrors?.slug, slug).toBeTruthy();
    }
  });

  it("giới hạn độ dài title/meta/keyword/takeaways/sources/faq/canonical", () => {
    const tooLongCases: Array<[string, Record<string, unknown>, keyof NonNullable<Extract<ParseStudioSeoInputResult, { ok: false }>["fieldErrors"]>]> = [
      ["seoTitle 121", { seoTitle: "x".repeat(121) }, "seoTitle"],
      ["seoDescription 401", { seoDescription: "x".repeat(401) }, "seoDescription"],
      ["focusKeyword 121", { focusKeyword: "x".repeat(121) }, "focusKeyword"],
      [
        "secondary keyword 121",
        { secondaryKeywords: ["x".repeat(121)] },
        "secondaryKeywords",
      ],
      ["focusKeyword array too many", { secondaryKeywords: Array.from({ length: 11 }, (_, i) => `k${i}`) }, "secondaryKeywords"],
      ["takeaway 301", { keyTakeaways: ["x".repeat(301)] }, "keyTakeaways"],
      ["source title 301", { sources: [{ title: "x".repeat(301), url: "https://example.com", publisher: "", accessedAt: "" }] }, "sources"],
      ["source publisher 201", { sources: [{ title: "A", url: "https://example.com", publisher: "x".repeat(201), accessedAt: "" }] }, "sources"],
      ["source url 2049", { sources: [{ title: "A", url: `https://example.com/${"x".repeat(2040)}`, publisher: "", accessedAt: "" }] }, "sources"],
      ["faq question 301", { faq: [{ question: "x".repeat(301), answer: "Đáp" }] }, "faq"],
      ["faq answer 2001", { faq: [{ question: "Hỏi?", answer: "x".repeat(2001) }] }, "faq"],
      ["canonical 501", { canonicalUrl: `/${"x".repeat(500)}` }, "canonicalUrl"],
    ];
    for (const [name, override, field] of tooLongCases) {
      const result = parseStudioSeoInput(makeInput(override));
      expectError(result);
      expect(result.fieldErrors?.[field], name).toBeTruthy();
    }

    const tooManyKeywords = parseStudioSeoInput(
      makeInput({ secondaryKeywords: Array.from({ length: 11 }, (_, i) => `k${i}`) }),
    );
    expectError(tooManyKeywords);
    expect(tooManyKeywords.fieldErrors?.secondaryKeywords).toContain("Tối đa 10");

    const tooManyTakeaways = parseStudioSeoInput(
      makeInput({ keyTakeaways: Array.from({ length: 6 }, (_, i) => `ý ${i}`) }),
    );
    expectError(tooManyTakeaways);
    expect(tooManyTakeaways.fieldErrors?.keyTakeaways).toContain("Tối đa 5");

    const tooManySources = parseStudioSeoInput(
      makeInput({
        sources: Array.from({ length: 11 }, (_, i) => ({
          title: `Nguồn ${i}`,
          url: "https://example.com",
          publisher: "",
          accessedAt: "",
        })),
      }),
    );
    expectError(tooManySources);
    expect(tooManySources.fieldErrors?.sources).toContain("Tối đa 10");

    const tooManyFaq = parseStudioSeoInput(
      makeInput({
        faq: Array.from({ length: 11 }, (_, i) => ({ question: `Hỏi ${i}?`, answer: "Đáp" })),
      }),
    );
    expectError(tooManyFaq);
    expect(tooManyFaq.fieldErrors?.faq).toContain("Tối đa 10");
  });

  it("mảng từ khóa/takeaways không nhận phần tử rỗng hoặc sai kiểu", () => {
    for (const override of [
      { secondaryKeywords: [""] },
      { secondaryKeywords: ["   "] },
      { secondaryKeywords: [42] },
      { secondaryKeywords: "không phải mảng" },
      { keyTakeaways: [""] },
      { keyTakeaways: [null] },
      { keyTakeaways: "một dòng" },
    ] as Record<string, unknown>[]) {
      const result = parseStudioSeoInput(makeInput(override));
      expectError(result);
      expect(
        result.fieldErrors?.secondaryKeywords ?? result.fieldErrors?.keyTakeaways,
        JSON.stringify(override),
      ).toBeTruthy();
    }
  });

  it("articleType/noindex/boolean sai kiểu bị từ chối", () => {
    for (const articleType of ["", "bogus", "NEWS", null, 1]) {
      const result = parseStudioSeoInput(makeInput({ articleType }));
      expectError(result);
      expect(result.fieldErrors?.articleType, String(articleType)).toBeTruthy();
    }
    for (const noindex of ["false", "true", 0, 1, null, undefined]) {
      const result = parseStudioSeoInput(makeInput({ noindex }));
      expectError(result);
      expect(result.fieldErrors?.noindex, String(noindex)).toBeTruthy();
    }
    expect(parseStudioSeoInput(makeInput({ noindex: true })).ok).toBe(true);
  });

  it("nguồn ngoài: chỉ nhận URL http(s) và ngày YYYY-MM-DD hợp lệ", () => {
    for (const url of [
      "ftp://example.com/a",
      "javascript:alert(1)",
      "/bai-viet/noi-bo",
      "example.com/a",
      "https://",
      "mailto:toasoan@matchanews.example",
    ]) {
      const result = parseStudioSeoInput(
        makeInput({ sources: [{ title: "Báo A", url, publisher: "", accessedAt: "" }] }),
      );
      expectError(result);
      expect(result.fieldErrors?.sources, url).toContain("http:// hoặc https://");
    }
    for (const accessedAt of ["2026-02-31", "2026-2-3", "20/12/2026", "2026-12-20T00:00", "x".repeat(11)]) {
      const result = parseStudioSeoInput(
        makeInput({
          sources: [
            { title: "Báo A", url: "https://example.com/a", publisher: "", accessedAt },
          ],
        }),
      );
      expectError(result);
      expect(result.fieldErrors?.sources, accessedAt).toBeTruthy();
    }
    const ok = parseStudioSeoInput(
      makeInput({
        sources: [
          { title: "A", url: "http://example.com/a?x=1", publisher: "", accessedAt: "" },
          { title: "B", url: "https://example.org/b", publisher: "B", accessedAt: "2028-02-29" },
        ],
      }),
    );
    expect(ok.ok).toBe(true);
  });

  it("FAQ: chặn cặp thiếu câu hỏi hoặc thiếu câu trả lời", () => {
    const missingAnswer = parseStudioSeoInput(
      makeInput({ faq: [{ question: "Hỏi?", answer: "  " }] }),
    );
    expectError(missingAnswer);
    expect(missingAnswer.fieldErrors?.faq).toContain("Cần nhập câu trả lời");

    const missingQuestion = parseStudioSeoInput(
      makeInput({ faq: [{ question: " ", answer: "Đáp" }] }),
    );
    expectError(missingQuestion);
    expect(missingQuestion.fieldErrors?.faq).toContain("Cần nhập câu hỏi");

    const partialSource = parseStudioSeoInput(
      makeInput({ sources: [{ title: "", url: "https://example.com/a", publisher: "", accessedAt: "" }] }),
    );
    expectSuccess(partialSource);
    expect(partialSource.value.sources).toHaveLength(1);

    const extraKey = parseStudioSeoInput(
      makeInput({ faq: [{ question: "Hỏi?", answer: "Đáp", approved: true }] }),
    );
    expectError(extraKey);
    expect(extraKey.fieldErrors?.faq).toBeTruthy();
  });

  it("canonical: làm sạch tracking, từ chối protocol/path nguy hiểm", () => {
    for (const canonicalUrl of [
      "javascript:alert(1)",
      "//evil.example/a",
      "/\\evil.example",
      "/bai-viet/a b",
      "https://matchanews.example/a\nb",
      "mailto:toasoan@matchanews.example",
      "bai-viet/khong-co-goc",
    ]) {
      const result = parseStudioSeoInput(makeInput({ canonicalUrl }));
      expectError(result);
      expect(result.fieldErrors?.canonicalUrl, JSON.stringify(canonicalUrl)).toContain(
        "Canonical phải là URL",
      );
    }
  });

  it("media: chỉ nhận rỗng hoặc UUID", () => {
    for (const field of ["coverMediaId", "ogMediaId"] as const) {
      for (const value of ["media-1", "123", "  x  ", `${COVER_ID}x`, null]) {
        const result = parseStudioSeoInput(makeInput({ [field]: value }));
        expectError(result);
        expect(result.fieldErrors?.[field], `${field}=${String(value)}`).toBeTruthy();
      }
      for (const value of ["media-1", "123", "  x  ", `${COVER_ID}x`]) {
        const result = parseStudioSeoInput(makeInput({ [field]: value }));
        expectError(result);
        expect(result.fieldErrors?.[field], `${field}=${String(value)}`).toContain(
          "Mã ảnh không hợp lệ",
        );
      }
      expect(parseStudioSeoInput(makeInput({ [field]: "" })).ok, field).toBe(true);
      expect(parseStudioSeoInput(makeInput({ [field]: COVER_ID.toUpperCase() })).ok, field).toBe(
        true,
      );
    }
  });

  it("lịch xuất bản: chỉ nhận rỗng hoặc YYYY-MM-DDTHH:mm hợp lệ (chặn ngày ảo)", () => {
    for (const scheduledForLocal of [
      "2026-12-25",
      "2026-12-25 09:30",
      "2026-12-25T09:30:00",
      "2026-12-25T09:30+07:00",
      "25/12/2026 09:30",
      "2026-02-31T09:30",
      "2026-12-25T24:00",
      "2026-12-25T09:60",
      "x".repeat(17),
    ]) {
      const result = parseStudioSeoInput(makeInput({ scheduledForLocal }));
      expectError(result);
      expect(result.fieldErrors?.scheduledFor, scheduledForLocal).toBeTruthy();
    }
    expect(parseStudioSeoInput(makeInput({ scheduledForLocal: " 2027-01-01T00:00 " })).ok).toBe(
      true,
    );
  });
});
