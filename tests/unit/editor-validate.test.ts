import { describe, expect, it } from "vitest";
import { compileTiptapContent } from "@/lib/editor/compile";
import {
  MAX_TIPTAP_DEPTH,
  MAX_TIPTAP_NODES,
  TiptapValidationError,
  validateTiptapDoc,
} from "@/lib/editor/schema";
import type { TiptapDoc, TiptapNode } from "@/lib/editor/types";

const text = (value: string, marks?: TiptapNode["marks"]): TiptapNode => ({
  type: "text",
  text: value,
  ...(marks ? { marks } : {}),
});

const baseDoc = (): TiptapDoc => ({
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [text("Tiêu đề mục")] },
    { type: "paragraph", content: [text("Nội dung hợp lệ.")] },
  ],
});

const wrap = (content: TiptapNode[]): TiptapDoc => ({ type: "doc", content });

function expectIssue(
  input: unknown,
  pattern: RegExp,
  options?: Parameters<typeof validateTiptapDoc>[1],
) {
  const result = validateTiptapDoc(input, options);
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.issues.join("\n")).toMatch(pattern);
  }
}

describe("validateTiptapDoc — accepts valid content", () => {
  it("accepts a document using every allowlisted node and mark", () => {
    const full = wrap([
      { type: "heading", attrs: { level: 2 }, content: [text("H2")] },
      { type: "heading", attrs: { level: 3 }, content: [text("H3")] },
      { type: "heading", attrs: { level: 4 }, content: [text("H4")] },
      {
        type: "paragraph",
        content: [
          text("bold", [{ type: "bold" }]),
          text("italic", [{ type: "italic" }]),
          text("strike", [{ type: "strike" }]),
          text("code", [{ type: "code" }]),
          text("link", [{ type: "link", attrs: { href: "https://example.com" } }]),
          { type: "hardBreak" },
          { type: "source", attrs: { href: "https://example.com/nguon", label: "1" } },
        ],
      },
      {
        type: "bulletList",
        content: [{ type: "listItem", content: [{ type: "paragraph", content: [text("a")] }] }],
      },
      {
        type: "orderedList",
        attrs: { start: 2 },
        content: [{ type: "listItem", content: [{ type: "paragraph", content: [text("b")] }] }],
      },
      { type: "blockquote", content: [{ type: "paragraph", content: [text("q")] }] },
      { type: "codeBlock", attrs: { language: "ts" }, content: [text("const x = 1;")] },
      { type: "horizontalRule" },
      {
        type: "image",
        attrs: {
          src: "/images/a.webp",
          alt: "Ảnh",
          width: 800,
          height: 600,
          caption: "c",
          credit: "r",
        },
      },
      {
        type: "image",
        attrs: { src: "https://cdn.example.com/b.webp", alt: "", decorative: true },
      },
      {
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [
              { type: "tableHeader", content: [{ type: "paragraph", content: [text("H")] }] },
              {
                type: "tableCell",
                attrs: { colspan: 2, rowspan: 1 },
                content: [{ type: "paragraph", content: [text("C")] }],
              },
            ],
          },
        ],
      },
      {
        type: "callout",
        attrs: { tone: "tip", title: "Mẹo" },
        content: [{ type: "paragraph", content: [text("callout")] }],
      },
      { type: "sidenote", content: [{ type: "paragraph", content: [text("note")] }] },
      {
        type: "embed",
        attrs: { src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ", title: "Video" },
      },
    ]);

    const result = validateTiptapDoc(full, { allowedImageHosts: ["cdn.example.com"] });
    expect(result.ok).toBe(true);
  });
});

describe("validateTiptapDoc — rejects unsafe/invalid content", () => {
  it("rejects non-objects, wrong root and extra fields", () => {
    expectIssue(null, /expected/i);
    expectIssue({ type: "paragraph" }, /root node must be "doc"/);
    expectIssue({ ...baseDoc(), extra: true }, /extra/i);
    expectIssue(
      wrap([{ type: "paragraph", content: [text("x")], unknown: 1 } as unknown as TiptapNode]),
      /Unrecognized key: "unknown"/,
    );
  });

  it("rejects unknown nodes and marks (including script/iframe/rawHtml)", () => {
    for (const type of ["script", "style", "iframe", "rawHtml", "object", "form", "embedHtml"]) {
      expectIssue(wrap([{ type }]), new RegExp(`unsupported node "${type}"`));
    }
    expectIssue(
      wrap([{ type: "paragraph", content: [text("x", [{ type: "underline" }])] }]),
      /unsupported mark "underline"/,
    );
  });

  it("rejects unsafe links on marks and source nodes", () => {
    for (const href of [
      "javascript:alert(1)",
      "JAVASCRIPT:alert(1)",
      "data:text/html,<script>",
      "vbscript:msgbox(1)",
      "//evil.example/x",
      "bai-viet/khong-co-gach-cheo",
    ]) {
      expectIssue(
        wrap([
          {
            type: "paragraph",
            content: [text("x", [{ type: "link", attrs: { href } }])],
          },
        ]),
        /link href must be/,
      );
    }
    expectIssue(
      wrap([{ type: "source", attrs: { href: "javascript:alert(1)", label: "1" } }]),
      /source href must be/,
    );
    expectIssue(
      wrap([{ type: "source", attrs: { href: "https://example.com", label: "" } }]),
      /source label/,
    );
  });

  it("enforces heading levels H2–H4", () => {
    for (const level of [1, 5, 0, "2", undefined]) {
      expectIssue(
        wrap([{ type: "heading", attrs: { level }, content: [text("x")] }]),
        /heading level must be 2, 3 or 4/,
      );
    }
  });

  it("enforces image rules: allowed source, alt unless decorative, dimensions", () => {
    expectIssue(
      wrap([{ type: "image", attrs: { src: "javascript:alert(1)", alt: "x" } }]),
      /image src must be/,
    );
    expectIssue(
      wrap([{ type: "image", attrs: { src: "data:image/png;base64,AAAA", alt: "x" } }]),
      /image src must be/,
    );
    expectIssue(
      wrap([{ type: "image", attrs: { src: "https://evil.example/a.webp", alt: "x" } }]),
      /image src must be/,
      { allowedImageHosts: ["cdn.example.com"] },
    );
    expectIssue(
      wrap([{ type: "image", attrs: { src: "/a.webp", alt: "  " } }]),
      /image alt is required unless decorative/,
    );
    expectIssue(
      wrap([{ type: "image", attrs: { src: "/a.webp", alt: "x", width: 0 } }]),
      /image width/,
    );
    expectIssue(
      wrap([{ type: "image", attrs: { src: "/a.webp", alt: "x", height: 20_001 } }]),
      /image height/,
    );
  });

  it("enforces embed allowlist", () => {
    for (const src of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "http://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      "https://www.youtube-nocookie.com/watch?v=dQw4w9WgXcQ",
      "https://player.vimeo.com/video/abc",
      "https://evil.example/embed/dQw4w9WgXcQ",
      "javascript:alert(1)",
      "https://www.youtube-nocookie.com/embed/short",
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1",
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ#t=10",
      "https://www.youtube-nocookie.com:444/embed/dQw4w9WgXcQ",
      "https://user:pass@www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    ]) {
      expectIssue(wrap([{ type: "embed", attrs: { src } }]), /embed src must be/);
    }
    expectIssue(
      wrap([
        {
          type: "embed",
          attrs: { src: "https://player.vimeo.com/video/123456789", title: "x".repeat(161) },
        },
      ]),
      /embed title/,
    );
  });

  it("validates callout, list start, code language and table spans", () => {
    expectIssue(wrap([{ type: "callout", attrs: { tone: "danger" } }]), /callout tone/);
    expectIssue(wrap([{ type: "callout", attrs: { title: "x".repeat(161) } }]), /callout title/);
    expectIssue(wrap([{ type: "orderedList", attrs: { start: 0 } }]), /orderedList start/);
    expectIssue(
      wrap([{ type: "codeBlock", attrs: { language: 'js" onmouseover="x' } }]),
      /codeBlock language/,
    );
    expectIssue(wrap([{ type: "tableCell", attrs: { colspan: 11 } }]), /table colspan/);
    expectIssue(wrap([{ type: "tableHeader", attrs: { rowspan: 1.5 } }]), /table rowspan/);
  });

  it("rejects unexpected attributes and bad text nodes", () => {
    expectIssue(
      wrap([{ type: "paragraph", attrs: { style: "color:red" }, content: [text("x")] }]),
      /unsupported attributes style/,
    );
    expectIssue(
      wrap([
        {
          type: "heading",
          attrs: { level: 2, onclick: "alert(1)" },
          content: [text("x")],
        },
      ]),
      /unsupported attributes onclick on "heading"/,
    );
    expectIssue(
      wrap([{ type: "image", attrs: { src: "/a.webp", alt: "x", onerror: "alert(1)" } }]),
      /unsupported attributes onerror on "image"/,
    );
    expectIssue(
      wrap([
        {
          type: "paragraph",
          content: [
            text("x", [
              { type: "link", attrs: { href: "https://example.com", onclick: "alert(1)" } },
            ]),
          ],
        },
      ]),
      /unsupported attributes onclick on mark "link"/,
    );
    expectIssue(
      wrap([
        {
          type: "paragraph",
          content: [text("x", [{ type: "bold", attrs: { style: "color:red" } }])],
        },
      ]),
      /unsupported attributes style on mark "bold"/,
    );
    expectIssue(
      wrap([{ type: "paragraph", content: [{ type: "text" }] }]),
      /text node requires a text string/,
    );
    expectIssue(
      wrap([{ type: "paragraph", content: [{ type: "text", text: "x", content: [text("y")] }] }]),
      /text node cannot have child nodes/,
    );
  });

  it("rejects documents beyond depth, node and text limits", () => {
    let deep: TiptapNode = { type: "paragraph", content: [text("sâu")] };
    for (let i = 0; i < MAX_TIPTAP_DEPTH + 1; i += 1) {
      deep = { type: "blockquote", content: [deep] };
    }
    expectIssue(wrap([deep]), /max depth/);

    const tooMany: TiptapNode[] = Array.from({ length: MAX_TIPTAP_NODES }, () => ({
      type: "paragraph",
    }));
    expectIssue(wrap(tooMany), /exceeds 10000 nodes/);

    expectIssue(
      wrap([{ type: "paragraph", content: [text("x".repeat(200_001))] }]),
      /exceeds 200000 characters/,
    );
  });
});

describe("compileTiptapContent", () => {
  it("compiles a valid document into html, toc, text, excerpt, search text and reading time", () => {
    const input = wrap([
      { type: "heading", attrs: { level: 2 }, content: [text("Công nghệ mới")] },
      {
        type: "paragraph",
        content: [
          text("Trí tuệ nhân tạo "),
          text("đang thay đổi", [{ type: "bold" }]),
          text(" cách chúng ta đọc tin."),
        ],
      },
      {
        type: "callout",
        attrs: { tone: "note" },
        content: [{ type: "paragraph", content: [text("Ghi chú: nội dung mẫu.")] }],
      },
      {
        type: "image",
        attrs: { src: "https://cdn.example.com/anh.webp", alt: "Minh hoạ", caption: "Ảnh mẫu" },
      },
    ]);

    const compiled = compileTiptapContent(input, { allowedImageHosts: ["cdn.example.com"] });

    expect(compiled.html).toContain('<h2 id="cong-nghe-moi">Công nghệ mới</h2>');
    expect(compiled.html).toContain("<strong>đang thay đổi</strong>");
    expect(compiled.html).toContain('<figure class="prose-figure">');
    expect(compiled.toc).toEqual([{ id: "cong-nghe-moi", text: "Công nghệ mới", level: 2 }]);
    expect(compiled.contentText).toContain("Công nghệ mới");
    expect(compiled.contentText).toContain("Trí tuệ nhân tạo đang thay đổi cách chúng ta đọc tin.");
    expect(compiled.contentText).toContain("Ảnh mẫu");
    expect(compiled.autoExcerpt.length).toBeGreaterThan(0);
    expect(compiled.autoExcerpt.length).toBeLessThanOrEqual(160);
    expect(compiled.searchText).toBe(compiled.searchText.toLowerCase());
    expect(compiled.searchText).toContain("cong nghe moi");
    expect(compiled.searchText).not.toMatch(/[ăâđêôơư]/);
    expect(compiled.readingMinutes).toBe(1);
    expect(compiled.wordCount).toBeGreaterThan(10);
  });

  it("throws TiptapValidationError with issues for invalid input", () => {
    const bad = wrap([{ type: "script" }]);
    expect(() => compileTiptapContent(bad)).toThrow(TiptapValidationError);
    try {
      compileTiptapContent(bad);
    } catch (error) {
      expect(error).toBeInstanceOf(TiptapValidationError);
      expect((error as TiptapValidationError).issues.join("")).toContain(
        'unsupported node "script"',
      );
    }
  });
});
