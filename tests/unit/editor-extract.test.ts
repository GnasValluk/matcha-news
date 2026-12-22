import { describe, expect, it } from "vitest";
import {
  buildExcerpt,
  calculateReadingTime,
  extractPlainText,
  extractToc,
  rawText,
} from "@/lib/editor/extract";
import { renderTiptapDoc } from "@/lib/editor/render";
import type { TiptapDoc, TiptapNode } from "@/lib/editor/types";

const text = (value: string): TiptapNode => ({ type: "text", text: value });
const doc = (...content: TiptapNode[]): TiptapDoc => ({ type: "doc", content });

describe("extractPlainText / rawText", () => {
  const sample = doc(
    { type: "heading", attrs: { level: 2 }, content: [text("Mở đầu")] },
    {
      type: "paragraph",
      content: [
        text("Xin chào "),
        text("bạn đọc"),
        { type: "hardBreak" },
        text("dòng hai"),
        { type: "source", attrs: { href: "https://example.com", label: "1" } },
      ],
    },
    {
      type: "bulletList",
      content: [
        { type: "listItem", content: [{ type: "paragraph", content: [text("Mục A")] }] },
        { type: "listItem", content: [{ type: "paragraph", content: [text("Mục B")] }] },
      ],
    },
    {
      type: "codeBlock",
      attrs: { language: "ts" },
      content: [text("const a = 1;\nconst b = 2;")],
    },
    { type: "horizontalRule" },
    { type: "image", attrs: { src: "/a.webp", alt: "x", caption: "Chú thích ảnh" } },
    { type: "embed", attrs: { src: "https://player.vimeo.com/video/123456789" } },
  );

  it("collects block text with sensible separators and excludes source/horizontalRule", () => {
    const plain = extractPlainText(sample);
    expect(plain).toContain("Mở đầu");
    expect(plain).toContain("Xin chào bạn đọc dòng hai");
    expect(plain).toContain("Mục A");
    expect(plain).toContain("Mục B");
    expect(plain).toContain("const a = 1;\nconst b = 2;");
    expect(plain).toContain("Chú thích ảnh");
    expect(plain).not.toContain("\n\n\n");
    expect(plain.startsWith("\n")).toBe(false);
    expect(plain.endsWith("\n")).toBe(false);
    expect(plain).not.toContain("https://example.com");
  });

  it("rawText handles text, hardBreak, image/embed/source and codeBlock", () => {
    expect(rawText(text("abc"))).toBe("abc");
    expect(rawText({ type: "hardBreak" })).toBe("\n");
    expect(rawText({ type: "image", attrs: { alt: "x" } })).toBe("");
    expect(rawText({ type: "source", attrs: { label: "1" } })).toBe("");
    expect(
      rawText({
        type: "paragraph",
        content: [text("a"), { type: "hardBreak" }, text("b")],
      }),
    ).toBe("a\nb");
  });

  it("returns an empty string for an empty document", () => {
    expect(extractPlainText({ type: "doc" })).toBe("");
  });
});

describe("calculateReadingTime", () => {
  it("returns 0 for empty text and at least 1 minute for any words", () => {
    expect(calculateReadingTime("")).toEqual({ minutes: 0, words: 0 });
    expect(calculateReadingTime("   ...   ")).toEqual({ minutes: 0, words: 0 });
    expect(calculateReadingTime("Matcha")).toEqual({ minutes: 1, words: 1 });
  });

  it("counts Vietnamese words with diacritics as single tokens and rounds up", () => {
    const words220 = Array.from({ length: 220 }, () => "trà").join(" ");
    expect(calculateReadingTime(words220)).toEqual({ minutes: 1, words: 220 });

    const words221 = Array.from({ length: 221 }, () => "trà").join(" ");
    expect(calculateReadingTime(words221)).toEqual({ minutes: 2, words: 221 });

    const dashWords = Array.from({ length: 440 }, () => "ủ-chậm").join(" ");
    expect(calculateReadingTime(dashWords)).toEqual({ minutes: 4, words: 880 });
  });

  it("supports a custom reading speed and falls back for invalid wpm", () => {
    const words = Array.from({ length: 100 }, () => "chữ").join(" ");
    expect(calculateReadingTime(words, 100)).toEqual({ minutes: 1, words: 100 });
    expect(calculateReadingTime(words, 0)).toEqual({ minutes: 1, words: 100 });
    expect(calculateReadingTime(words, -5)).toEqual({ minutes: 1, words: 100 });
  });
});

describe("buildExcerpt", () => {
  it("returns short text unchanged and collapses whitespace", () => {
    expect(buildExcerpt("  Xin   chào\nbạn đọc. ")).toBe("Xin chào bạn đọc.");
    expect(buildExcerpt("", 160)).toBe("");
  });

  it("cuts long text at a word boundary within the limit and adds an ellipsis", () => {
    const long =
      "Matcha @ News là tạp chí số ấm như tờ giấy washi, tinh tế như chén trà và sắc như một góc nhìn được viết tử tế.";
    const excerpt = buildExcerpt(long, 60);
    expect(excerpt.length).toBeLessThanOrEqual(60);
    expect(excerpt.endsWith("…")).toBe(true);
    const body = excerpt.slice(0, -1);
    expect(long.startsWith(body)).toBe(true);
    expect(body.endsWith("-")).toBe(false);
    expect(body.endsWith(" ")).toBe(false);
  });

  it("handles a long single word and respects the minimum limit", () => {
    const single = "a".repeat(100);
    const excerpt = buildExcerpt(single, 30);
    expect(excerpt.length).toBeLessThanOrEqual(30);
    expect(excerpt.endsWith("…")).toBe(true);

    const tinyLimit = buildExcerpt("một hai ba bốn năm sáu bảy tám chín mười", 5);
    expect(tinyLimit.length).toBeLessThanOrEqual(20);
  });
});

describe("extractToc", () => {
  it("matches the ids and order produced by renderTiptapDoc", () => {
    const input = doc(
      { type: "heading", attrs: { level: 2 }, content: [text("Công nghệ & Đời sống")] },
      { type: "paragraph", content: [text("bỏ qua")] },
      { type: "heading", attrs: { level: 1 }, content: [text("H1 bị bỏ")] },
      { type: "heading", attrs: { level: 3 }, content: [text("Công nghệ & Đời sống")] },
      { type: "heading", attrs: { level: 4 }, content: [text("  ")] },
      { type: "heading", attrs: { level: 2 }, content: [text("😀")] },
      {
        type: "blockquote",
        content: [{ type: "heading", attrs: { level: 2 }, content: [text("Trong trích dẫn")] }],
      },
    );

    const toc = extractToc(input);
    const rendered = renderTiptapDoc(input);

    expect(toc).toEqual(rendered.toc);
    expect(toc.map((entry) => entry.id)).toEqual([
      "cong-nghe-doi-song",
      "cong-nghe-doi-song-2",
      "muc-1",
      "trong-trich-dan",
    ]);
    expect(toc[0]?.level).toBe(2);
    expect(toc[1]?.level).toBe(3);
  });

  it("returns an empty list for documents without headings", () => {
    expect(extractToc(doc({ type: "paragraph", content: [text("x")] }))).toEqual([]);
  });
});
