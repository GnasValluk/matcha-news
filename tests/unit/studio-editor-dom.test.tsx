// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import {
  clipboardHasImage,
  STUDIO_EDITOR_BASE_PROPS,
  STUDIO_EDITOR_EXTENSIONS,
} from "@/features/studio/editor-extensions";
import { sanitizeEditorDoc } from "@/features/studio/editor-model";
import { compileTiptapContent } from "@/lib/editor/compile";
import type { TiptapDoc } from "@/lib/editor/types";

let editor: Editor | null = null;

function createEditor(content?: TiptapDoc): Editor {
  const element = document.createElement("div");
  document.body.appendChild(element);
  editor = new Editor({
    element,
    extensions: STUDIO_EDITOR_EXTENSIONS,
    content: content ?? { type: "doc", content: [{ type: "paragraph" }] },
    editorProps: { ...STUDIO_EDITOR_BASE_PROPS },
  });
  return editor;
}

afterEach(() => {
  editor?.destroy();
  editor = null;
  document.body.innerHTML = "";
});

const RICH_DOC: TiptapDoc = {
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 2 },
      content: [{ type: "text", text: "Mở đầu" }],
    },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Chữ ", marks: [{ type: "bold" }] },
        { type: "text", text: "nghiêng", marks: [{ type: "italic" }] },
        { type: "text", text: " gạch", marks: [{ type: "strike" }] },
        { type: "text", text: " mã", marks: [{ type: "code" }] },
        { type: "hardBreak" },
        {
          type: "text",
          text: "liên kết",
          marks: [{ type: "link", attrs: { href: "https://example.com/bai" } }],
        },
        { type: "source", attrs: { href: "https://nguon.example/bai", label: "Nguồn" } },
      ],
    },
    {
      type: "bulletList",
      content: [
        {
          type: "listItem",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "Mục không thứ tự" }] },
          ],
        },
      ],
    },
    {
      type: "orderedList",
      attrs: { start: 3 },
      content: [
        {
          type: "listItem",
          content: [{ type: "paragraph", content: [{ type: "text", text: "Mục thứ ba" }] }],
        },
      ],
    },
    {
      type: "blockquote",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Trích dẫn" }] }],
    },
    {
      type: "codeBlock",
      attrs: { language: "ts" },
      content: [{ type: "text", text: "const a = 1;" }],
    },
    { type: "horizontalRule" },
    {
      type: "image",
      attrs: {
        src: "/illustrations/cover-ai.svg",
        alt: "Minh hoạ AI",
        width: 1600,
        height: 900,
        caption: "Chú thích ảnh",
        credit: "Matcha @ News",
      },
    },
    {
      type: "callout",
      attrs: { tone: "warning", title: "Lưu ý" },
      content: [{ type: "paragraph", content: [{ type: "text", text: "Nội dung callout" }] }],
    },
    {
      type: "sidenote",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Ghi chú bên lề" }] }],
    },
    {
      type: "embed",
      attrs: {
        src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
        title: "Video minh hoạ",
      },
    },
    {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [
            {
              type: "tableHeader",
              content: [{ type: "paragraph", content: [{ type: "text", text: "Cột A" }] }],
            },
            {
              type: "tableHeader",
              content: [{ type: "paragraph", content: [{ type: "text", text: "Cột B" }] }],
            },
          ],
        },
        {
          type: "tableRow",
          content: [
            {
              type: "tableCell",
              content: [{ type: "paragraph", content: [{ type: "text", text: "Ô 1" }] }],
            },
            {
              type: "tableCell",
              content: [{ type: "paragraph", content: [{ type: "text", text: "Ô 2" }] }],
            },
          ],
        },
      ],
    },
  ],
};

describe("Extension Tiptap Studio khớp allowlist P2-03 (P3-04)", () => {
  it("nạp đủ node/mark allowlist, JSON sau làm sạch luôn qua compileTiptapContent (không attr null/thừa)", () => {
    const instance = createEditor(RICH_DOC);
    const raw = instance.getJSON() as unknown as TiptapDoc;
    const sanitized = sanitizeEditorDoc(raw);

    // Không được rò attr mặc định của Tiptap như null/colwidth/target/rel/type.
    const serialized = JSON.stringify(raw);
    expect(serialized).not.toContain("colwidth");
    expect(serialized).not.toContain('"target"');
    expect(serialized).not.toContain('"rel"');
    expect(serialized).not.toContain('"textAlign"');
    const sanitizedJson = JSON.stringify(sanitized);
    expect(sanitizedJson).not.toContain(":null");
    expect(sanitizedJson).not.toContain('"state"');

    expect(() => compileTiptapContent(raw)).not.toThrow();
    const compiled = compileTiptapContent(sanitized);
    expect(compiled.html).toContain('<h2 id="mo-dau">Mở đầu</h2>');
    expect(compiled.html).toContain('<strong>Chữ </strong>');
    expect(compiled.html).toContain("<em>nghiêng</em>");
    expect(compiled.html).toContain("<s> gạch</s>");
    expect(compiled.html).toContain("<code> mã</code>");
    expect(compiled.html).toContain(
      '<a href="https://example.com/bai" target="_blank" rel="noopener noreferrer">liên kết</a>',
    );
    expect(compiled.html).toContain('href="https://nguon.example/bai"');
    expect(compiled.html).toContain("[Nguồn]");
    expect(compiled.html).toContain("<ol start=\"3\">");
    expect(compiled.html).toContain("<blockquote>");
    expect(compiled.html).toContain('<code class="language-ts">const a = 1;</code>');
    expect(compiled.html).toContain("<hr />");
    expect(compiled.html).toContain("/illustrations/cover-ai.svg");
    expect(compiled.html).toContain("Minh hoạ AI");
    expect(compiled.html).toContain("Chú thích ảnh");
    expect(compiled.html).toContain("Matcha @ News");
    expect(compiled.html).toContain("callout--warning");
    expect(compiled.html).toContain("Nội dung callout");
    expect(compiled.html).toContain("Ghi chú bên lề");
    expect(compiled.html).toContain("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(compiled.html).toContain("<table>");
    expect(compiled.html).toContain("Cột A");
    expect(compiled.html).toContain("Ô 2");
    expect(compiled.toc).toEqual([{ id: "mo-dau", text: "Mở đầu", level: 2 }]);
  });

  it("chèn nội dung qua lệnh editor (heading, list, link, callout, ảnh, embed, source, table) rồi lưu sạch", () => {
    const instance = createEditor();
    const result = instance.commands.insertContent([
      { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Phần mới" }] },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Link mới",
            marks: [{ type: "link", attrs: { href: "https://example.com/moi" } }],
          },
          { type: "source", attrs: { href: "https://nguon.example/moi", label: "Nguồn mới" } },
        ],
      },
      {
        type: "orderedList",
        attrs: { start: 2 },
        content: [
          {
            type: "listItem",
            content: [{ type: "paragraph", content: [{ type: "text", text: "Bước hai" }] }],
          },
        ],
      },
      {
        type: "image",
        attrs: {
          src: "/illustrations/spot-ai.svg",
          alt: "Spot AI",
          decorative: false,
        },
      },
      {
        type: "embed",
        attrs: { src: "https://player.vimeo.com/video/76979871", title: "Vimeo" },
      },
      {
        type: "callout",
        attrs: { tone: "tip", title: "" },
        content: [{ type: "paragraph", content: [{ type: "text", text: "Mẹo mới" }] }],
      },
      {
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [
              {
                type: "tableHeader",
                content: [{ type: "paragraph", content: [{ type: "text", text: "H" }] }],
              },
            ],
          },
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "C" }] }],
              },
            ],
          },
        ],
      },
    ]);
    expect(result).toBe(true);

    const sanitized = sanitizeEditorDoc(instance.getJSON());
    const compiled = compileTiptapContent(sanitized);
    expect(compiled.html).toContain('<h3 id="phan-moi">Phần mới</h3>');
    expect(compiled.html).toContain(
      '<a href="https://example.com/moi" target="_blank" rel="noopener noreferrer">Link mới</a>',
    );
    expect(compiled.html).toContain("[Nguồn mới]");
    expect(compiled.html).toContain('<ol start="2">');
    expect(compiled.html).toContain("spot-ai.svg");
    expect(compiled.html).toContain("https://player.vimeo.com/video/76979871");
    expect(compiled.html).toContain("callout--tip");
    expect(compiled.html).toContain("Mẹo mới");
    expect(compiled.html).toContain("<table>");
    expect(compiled.toc).toEqual([{ id: "phan-moi", text: "Phần mới", level: 3 }]);
  });

  it("XSS/URL xấu trong JSON không qua được editor: link javascript bị bỏ, ảnh/embed sai allowlist bị từ chối", () => {
    const instance = createEditor();
    instance.commands.setContent({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Bấm",
              marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
            },
          ],
        },
      ],
    });
    const sanitized = sanitizeEditorDoc(instance.getJSON());
    const compiled = compileTiptapContent(sanitized);
    expect(compiled.html).not.toContain("javascript:");
    expect(compiled.html).toContain("Bấm");
    expect(compiled.html).not.toContain("<a ");

    instance.commands.setContent({
      type: "doc",
      content: [
        { type: "image", attrs: { src: "javascript:alert(1)", alt: "x" } },
        { type: "embed", attrs: { src: "https://evil.example/embed/x" } },
      ],
    });
    const blocked = sanitizeEditorDoc(instance.getJSON());
    const blockedBlocks = blocked.content ?? [];
    expect(blockedBlocks.some((node) => node.type === "image" || node.type === "embed")).toBe(false);
    expect(blockedBlocks.every((node) => node.type === "paragraph")).toBe(true);
    const blockedCompiled = compileTiptapContent(blocked);
    expect(blockedCompiled.html).not.toContain("javascript:");
    expect(blockedCompiled.html).not.toContain("evil.example");
  });

  it("editorProps: role textbox, aria-multiline, class prose Studio; transformPastedHTML lọc sạch ảnh/script", () => {
    expect(STUDIO_EDITOR_BASE_PROPS.attributes.role).toBe("textbox");
    expect(STUDIO_EDITOR_BASE_PROPS.attributes["aria-multiline"]).toBe("true");
    expect(STUDIO_EDITOR_BASE_PROPS.attributes.class).toContain("article-prose");
    expect(STUDIO_EDITOR_BASE_PROPS.attributes.class).toContain("studio-editor-surface");
    const cleaned = STUDIO_EDITOR_BASE_PROPS.transformPastedHTML(
      '<p onclick="x()">Chữ <img src="https://evil.example/a.png"></p><script>alert(1)</script>',
    );
    expect(cleaned).toBe("<p>Chữ </p>");
  });

  it("clipboardHasImage nhận ảnh từ items hoặc files, bỏ qua text/rỗng", () => {
    const withItem = { items: [{ type: "image/png" }], files: [] } as unknown as DataTransfer;
    const withFile = { items: [], files: [{ type: "image/jpeg" }] } as unknown as DataTransfer;
    const textOnly = { items: [{ type: "text/plain" }], files: [] } as unknown as DataTransfer;
    expect(clipboardHasImage(withItem)).toBe(true);
    expect(clipboardHasImage(withFile)).toBe(true);
    expect(clipboardHasImage(textOnly)).toBe(false);
    expect(clipboardHasImage(null)).toBe(false);
    expect(clipboardHasImage(undefined)).toBe(false);
  });
});
