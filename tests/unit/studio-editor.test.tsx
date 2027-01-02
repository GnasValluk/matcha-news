import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PostTable } from "@/components/studio/post-table";
import type { AuthActor } from "@/features/auth/permissions";
import {
  buildStudioPostEditHref,
  buildStudioPostPreviewHref,
  createEditorInitialDoc,
  isStudioPostId,
  normalizeEmbedInput,
  sanitizeEditorDoc,
  sanitizePastedHtml,
} from "@/features/studio/editor-model";
import { parseAutosaveStudioPostInput } from "@/features/studio/editor-schemas";
import { StudioEditorView } from "@/features/studio/editor-view";
import { buildStudioRecentPost } from "@/features/studio/model";
import { StudioPreviewView } from "@/features/studio/preview-view";
import type {
  StudioEditablePost,
  StudioEditorMediaList,
  StudioPostWorkflowData,
  StudioPreviewData,
  StudioRecentPost,
  StudioRecentPostRow,
} from "@/features/studio/types";
import { compileTiptapContent } from "@/lib/editor/compile";
import type { TiptapDoc } from "@/lib/editor/types";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");

const POST_ID = "22222222-2222-4222-8222-222222222222";
const actor = (role: AuthActor["role"], id = "user-1"): AuthActor => ({ id, role });

/* -------------------------------------------------------------------------- */
/* Model thuần: sanitize JSON, paste HTML, embed input, href                  */
/* -------------------------------------------------------------------------- */

describe("Mô hình trình soạn thảo Studio — làm sạch JSON về allowlist P2-03 (P3-04)", () => {
  it("isStudioPostId chỉ nhận UUID; href sửa/xem trước dựng đúng và ổn định", () => {
    expect(isStudioPostId(POST_ID)).toBe(true);
    expect(isStudioPostId(POST_ID.toUpperCase())).toBe(true);
    expect(isStudioPostId("post-1")).toBe(false);
    expect(isStudioPostId(POST_ID.slice(0, -1))).toBe(false);
    expect(isStudioPostId(null)).toBe(false);
    expect(isStudioPostId(123)).toBe(false);

    expect(buildStudioPostEditHref(POST_ID)).toBe(`/studio/bai-viet/${POST_ID}`);
    expect(buildStudioPostPreviewHref(POST_ID)).toBe(`/studio/bai-viet/${POST_ID}/xem-truoc`);
  });

  it("input rác → doc rỗng; createEditorInitialDoc bảo đảm có ít nhất một paragraph", () => {
    for (const junk of [null, undefined, "doc", 42, [], { type: "paragraph" }]) {
      expect(sanitizeEditorDoc(junk)).toEqual({ type: "doc", content: [] });
    }
    expect(createEditorInitialDoc({ type: "doc", content: [] })).toEqual({
      type: "doc",
      content: [{ type: "paragraph" }],
    });
    expect(
      createEditorInitialDoc({ type: "doc", content: [{ type: "paragraph" }, { type: "unknown" }] }),
    ).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
  });

  it("bỏ node/mark/attr lạ, kiểm URL, cắt giới hạn và luôn compile được bằng allowlist server", () => {
    const dirty = {
      type: "doc",
      attrs: { language: "vi", authorId: "giả" },
      content: [
        {
          type: "heading",
          attrs: { level: 1, textAlign: "center" },
          content: [
            {
              type: "text",
              text: "Tiêu đề",
              marks: [
                { type: "link", attrs: { href: "javascript:alert(1)", target: "_blank" } },
                { type: "bold", attrs: { color: "red" } },
                { type: "underline" },
                { type: "italic", attrs: { weird: true } },
                { type: "bold" },
              ],
            },
          ],
        },
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Xem ",
              marks: [
                { type: "link", attrs: { href: "https://example.com/bai?x=1", target: "_blank" } },
                { type: "code", attrs: { class: "x" } },
              ],
            },
            { type: "hardBreak", attrs: { bogus: true } },
            {
              type: "source",
              attrs: { href: "https://nguon.example/bai", label: "Nguồn rất dài quá mười sáu ký tự" },
            },
            { type: "source", attrs: { href: "javascript:alert(1)", label: "Xấu" } },
            { type: "source", attrs: { href: "/noi-bo", label: "Tương đối" } },
            { type: "image", attrs: { src: "https://example.com/a.png", alt: "Chèn inline" } },
            { type: "text", text: "" },
            "rác",
          ],
        },
        {
          type: "image",
          attrs: {
            src: "https://example.com/a.png",
            alt: " Ảnh minh hoạ ",
            width: 1200,
            height: 0,
            caption: "  Chú thích ảnh  ",
            credit: " Nguồn ảnh ",
            decorative: "yes",
            align: "center",
            altText: "lạ",
          },
        },
        { type: "image", attrs: { src: "https://example.com/b.png", alt: "   " } },
        {
          type: "image",
          attrs: {
            src: "https://example.com/c.png",
            alt: "bị bỏ vì decorative",
            decorative: true,
            width: 20_001,
            height: 800,
          },
        },
        { type: "image", attrs: { src: "javascript:alert(1)", alt: "x" } },
        { type: "image", attrs: { src: "data:image/png;base64,AAAA", alt: "x" } },
        { type: "image", attrs: { src: "https://user:pass@example.com/a.png", alt: "x" } },
        {
          type: "callout",
          attrs: { tone: "danger", title: `  ${"T".repeat(200)}  ` },
          content: [],
        },
        {
          type: "callout",
          attrs: { tone: "tip", title: "  Mẹo hay  " },
          content: [{ type: "paragraph", content: [{ type: "text", text: "Nội dung" }] }],
        },
        { type: "sidenote", content: [{ type: "paragraph" }] },
        {
          type: "embed",
          attrs: {
            src: "https://www.youtube-nocookie.com/embed/abcDEF12345?autoplay=1",
            title: "Có query",
          },
        },
        {
          type: "embed",
          attrs: { src: "https://www.youtube-nocookie.com/embed/abcDEF12345", title: `  ${"V".repeat(200)}  ` },
        },
        { type: "embed", attrs: { src: "https://evil.example/embed/abcDEF12345", title: "Lạ" } },
        {
          type: "codeBlock",
          attrs: { language: "TS" },
          content: [{ type: "text", text: "const a = 1;", marks: [{ type: "bold" }] }, { type: "hardBreak" }],
        },
        {
          type: "codeBlock",
          attrs: { language: "bad language!" },
          content: [{ type: "text", text: "x" }],
        },
        {
          type: "orderedList",
          attrs: { start: 3, type: "a" },
          content: [
            {
              type: "listItem",
              attrs: { checked: true },
              content: [{ type: "paragraph", content: [{ type: "text", text: "Mục" }] }],
            },
          ],
        },
        {
          type: "orderedList",
          attrs: { start: 1 },
          content: [{ type: "listItem", content: [] }, { type: "paragraph" }],
        },
        { type: "orderedList", attrs: { start: 999_999 }, content: [] },
        { type: "bulletList", content: [] },
        { type: "blockquote", content: [] },
        {
          type: "table",
          content: [
            {
              type: "tableRow",
              content: [
                {
                  type: "tableHeader",
                  attrs: { colspan: 12, rowspan: 0, colwidth: [100], align: "left" },
                  content: [{ type: "paragraph", content: [{ type: "text", text: "Cột" }] }],
                },
                {
                  type: "tableCell",
                  attrs: { colspan: 2, rowspan: 2 },
                  content: [],
                },
                { type: "tableCell", attrs: { colspan: -1, rowspan: 1.7 }, content: [] },
              ],
            },
            { type: "tableRow", content: [] },
          ],
        },
        { type: "horizontalRule", attrs: { bogus: true } },
        { type: "script", content: [{ type: "text", text: "alert(1)" }] },
        { type: "table", content: [] },
        { type: "paragraph", content: [{ type: "text", text: "Cuối" }] },
      ],
    };

    const clean = sanitizeEditorDoc(dirty);
    const blocks = clean.content ?? [];
    expect(blocks.map((block) => block.type)).toEqual([
      "heading",
      "paragraph",
      "image",
      "image",
      "callout",
      "callout",
      "sidenote",
      "embed",
      "codeBlock",
      "codeBlock",
      "orderedList",
      "orderedList",
      "blockquote",
      "table",
      "horizontalRule",
      "paragraph",
    ]);

    const heading = blocks[0];
    expect(heading?.attrs).toEqual({ level: 2 });
    const headingText = heading?.content?.[0];
    expect(headingText?.marks?.map((mark) => mark.type)).toEqual(["bold", "italic"]);
    expect(headingText?.marks?.every((mark) => mark.attrs === undefined)).toBe(true);

    const paragraph = blocks[1];
    // `source` dùng `safeHttpUrl` nên chấp nhận cả đường dẫn nội bộ `/noi-bo`; chỉ `javascript:` bị loại.
    expect(paragraph?.content?.map((node) => node.type)).toEqual([
      "text",
      "hardBreak",
      "source",
      "source",
    ]);
    const link = paragraph?.content?.[0]?.marks?.find((mark) => mark.type === "link");
    expect(link?.attrs).toEqual({ href: "https://example.com/bai?x=1" });
    const codeMark = paragraph?.content?.[0]?.marks?.find((mark) => mark.type === "code");
    expect(codeMark).toEqual({ type: "code" });
    const sourceAttrs = paragraph?.content?.[2]?.attrs;
    expect(sourceAttrs?.href).toBe("https://nguon.example/bai");
    expect(typeof sourceAttrs?.label).toBe("string");
    expect(String(sourceAttrs?.label).length).toBeLessThanOrEqual(16);
    expect(String(sourceAttrs?.label).startsWith("Nguồn")).toBe(true);
    expect(paragraph?.content?.[3]?.attrs).toEqual({ href: "/noi-bo", label: "Tương đối" });

    const image = blocks[2];
    expect(image?.attrs).toEqual({
      src: "https://example.com/a.png",
      alt: " Ảnh minh hoạ ",
      width: 1200,
      caption: "Chú thích ảnh",
      credit: "Nguồn ảnh",
    });
    const decorative = blocks[3];
    expect(decorative?.attrs).toEqual({
      src: "https://example.com/c.png",
      alt: "",
      decorative: true,
      height: 800,
    });

    expect(blocks[4]?.attrs).toEqual({ title: "T".repeat(160) });
    expect(blocks[5]?.attrs).toEqual({ tone: "tip", title: "Mẹo hay" });

    const embed = blocks[7];
    expect(embed?.attrs).toEqual({
      src: "https://www.youtube-nocookie.com/embed/abcDEF12345",
      title: "V".repeat(160),
    });

    expect(blocks[8]?.attrs).toEqual({ language: "ts" });
    expect(blocks[8]?.content).toEqual([{ type: "text", text: "const a = 1;" }]);
    expect(blocks[9]?.attrs).toBeUndefined();

    expect(blocks[10]?.attrs).toEqual({ start: 3 });
    expect(blocks[11]?.attrs).toBeUndefined();
    expect(blocks[11]?.content).toEqual([{ type: "listItem", content: [{ type: "paragraph" }] }]);

    const table = blocks[13];
    const row = table?.content?.[0];
    expect(row?.content?.[0]?.attrs).toEqual({ colspan: 10 });
    expect(row?.content?.[1]?.attrs).toEqual({ colspan: 2, rowspan: 2 });
    expect(row?.content?.[1]?.content).toEqual([{ type: "paragraph" }]);
    expect(row?.content?.[2]?.attrs).toBeUndefined();
    expect(row?.content?.[2]?.content).toEqual([{ type: "paragraph" }]);
    expect(table?.content).toHaveLength(1);

    // Kết quả sau làm sạch phải qua đúng validator + renderer server P2-03.
    const compiled = compileTiptapContent(clean);
    expect(compiled.html).toContain("Tiêu đề");
    expect(compiled.html).toContain("const a = 1;");
    expect(compiled.html).toContain("youtube-nocookie.com/embed/abcDEF12345");
    expect(compiled.html).not.toContain("autoplay");
    expect(compiled.html).not.toContain("javascript:");
    expect(compiled.html).not.toContain("alert(1)");
  });

  it("mark link trùng/không có href bị bỏ; thứ tự mark ổn định code → bold → italic → strike → link", () => {
    const doc: TiptapDoc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Chữ",
              marks: [
                { type: "link", attrs: { href: "/noi-bo" } },
                { type: "strike" },
                { type: "italic" },
                { type: "bold" },
                { type: "code" },
                { type: "link", attrs: { href: "https://example.com/khac" } },
                { type: "link", attrs: {} },
              ],
            },
          ],
        },
      ],
    };
    const clean = sanitizeEditorDoc(doc);
    const marks = clean.content?.[0]?.content?.[0]?.marks ?? [];
    expect(marks.map((mark) => mark.type)).toEqual(["code", "bold", "italic", "strike", "link"]);
    expect(marks[4]?.attrs).toEqual({ href: "/noi-bo" });
    for (const mark of marks.slice(0, 4)) expect(mark).not.toHaveProperty("attrs");
  });

  it("không nhận mark/node có attrs sai kiểu và tự bỏ node rỗng không hợp lệ", () => {
    const dirty = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: 123 }] },
        { type: "heading", attrs: { level: 5 }, content: [{ type: "text", text: "H" }] },
        { type: "heading", attrs: { level: 4 }, content: [] },
        { type: "listItem", content: [{ type: "paragraph" }] },
        { type: "text", text: "ngoài khối" },
        { type: "codeBlock", attrs: { language: "a".repeat(25) }, content: [] },
        { type: "table", content: [{ type: "tableRow", content: [{ type: "paragraph" }] }] },
      ],
    };
    const clean = sanitizeEditorDoc(dirty);
    expect(clean).toEqual({
      type: "doc",
      content: [
        { type: "paragraph" },
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "H" }] },
        { type: "heading", attrs: { level: 4 } },
        { type: "codeBlock" },
      ],
    });
    expect(() => compileTiptapContent(clean)).not.toThrow();
  });
});

describe("sanitizePastedHtml — dán từ ngoài sạch trước khi vào ProseMirror (P3-04)", () => {
  it("bỏ hẳn script/style/iframe/form/svg/comment, không giữ nội dung độc hại", () => {
    const out = sanitizePastedHtml(
      [
        "<!-- chú thích -->",
        "<p onclick=\"steal()\" style=\"color:red\">Đoạn <b>đậm</b> và <i>nghiêng</i></p>",
        "<script>alert(1)</script>",
        "<style>body{display:none}</style>",
        "<iframe src=\"https://evil.example\"></iframe>",
        "<svg><circle r=\"1\" /></svg>",
        "<form><button>Gửi</button></form>",
        "<o:p>word</o:p>",
      ].join(""),
    );
    expect(out).toContain("<p>Đoạn <strong>đậm</strong> và <em>nghiêng</em></p>");
    expect(out).toContain("word");
    expect(out).not.toMatch(/script|style|iframe|svg|form|button|onclick|steal/i);
    expect(out).not.toContain("alert(1)");
  });

  it("chuẩn hoá heading về H2–H4, giữ danh sách/trích dẫn/bảng với attr allowlist", () => {
    const out = sanitizePastedHtml(
      [
        "<h1 class=\"title\">Lớn</h1><h2>Hai</h2><h3>Ba</h3><h4>Bốn</h4><h5>Năm</h5><h6>Sáu</h6>",
        "<ul><li>Một</li></ul><ol start=\"4\" type=\"a\"><li>Bốn</li></ol><ol start=\"1\"><li>Một</li></ol>",
        "<blockquote cite=\"https://evil\"><p>Trích</p></blockquote>",
        "<table border=\"1\" data-x=\"y\"><thead><tr><th scope=\"col\">A</th></tr></thead><tbody><tr><td colspan=\"2\" rowspan=\"12\" width=\"99\">Ô</td><td colspan=\"1\">Khác</td></tr></tbody></table>",
        "<hr class=\"x\"><br/><p></p>",
      ].join(""),
    );
    expect(out).toContain("<h2>Lớn</h2><h2>Hai</h2><h3>Ba</h3><h4>Bốn</h4><h4>Năm</h4><h4>Sáu</h4>");
    expect(out).toContain("<ol start=\"4\"><li>Bốn</li></ol><ol><li>Một</li></ol>");
    expect(out).toContain("<blockquote><p>Trích</p></blockquote>");
    expect(out).toContain("<th>A</th>");
    expect(out).toContain('<td colspan="2">Ô</td><td>Khác</td>');
    expect(out).toContain("<tbody>");
    expect(out).not.toMatch(/type=|cite=|border=|width=|data-x=|rowspan="12"/);
    expect(out).toContain("<hr><br><p></p>");
  });

  it("link chỉ giữ href an toàn đã decode entity; chặn javascript/data/tương đối //", () => {
    const out = sanitizePastedHtml(
      [
        '<a href="https://example.com/a?x=1&amp;y=2" onclick="x()" target="_blank" rel="opener">Tốt</a>',
        '<a href="&#106;avascript:alert(1)">Xấu</a>',
        '<a href="  mailto:hi@example.com  ">Mail</a>',
        '<a href="/noi-bo">Nội bộ</a>',
        '<a href="//evil.example/x">Protocol-relative</a>',
        '<a href="data:text/html,<script>alert(1)</script>">Data</a>',
      ].join(""),
    );
    expect(out).toContain('<a href="https://example.com/a?x=1&amp;y=2">Tốt</a>');
    expect(out).toContain('<a>Xấu</a>');
    expect(out).toContain('<a href="mailto:hi@example.com">Mail</a>');
    expect(out).toContain('<a href="/noi-bo">Nội bộ</a>');
    expect(out).toContain('<a>Protocol-relative</a>');
    expect(out).not.toContain("javascript:");
    expect(out).not.toContain("evil.example");
    expect(out).not.toContain("data:");
    expect(out).not.toContain("script");
    expect(out).not.toMatch(/onclick|target=|rel=/);
  });

  it("bỏ mọi ảnh dán (kể cả figure), giữ code có class language-* hợp lệ", () => {
    const out = sanitizePastedHtml(
      [
        '<p>Trước</p><img src="https://evil.example/a.png" alt="x" onerror="alert(1)">',
        "<figure><img src=\"https://evil.example/b.png\"><figcaption>Chú thích còn lại</figcaption></figure>",
        '<pre><code class="language-TS hljs">const a = 1 &lt; 2;</code></pre>',
        '<code class="hljs language-!">x</code>',
      ].join(""),
    );
    expect(out).not.toContain("<img");
    expect(out).not.toContain("evil.example");
    expect(out).not.toContain("onerror");
    expect(out).not.toContain("figcaption");
    expect(out).toContain("Chú thích còn lại");
    expect(out).toContain('<pre><code class="language-ts">const a = 1 &lt; 2;</code></pre>');
    expect(out).toContain("<code>x</code>");
  });

  it("xử lý thẻ ghép/lồng kiểu <scr<script>ipt> và dấu < lẻ không thành thẻ", () => {
    const out = sanitizePastedHtml(
      '<p>a < b & c</p><scr<script>ipt>alert(1)</script><script>alert(2)</script>',
    );
    expect(out).not.toMatch(/<script/i);
    expect(out).not.toContain("alert(2)");
    expect(out).toContain("<p>a &lt; b & c</p>");
    // `<` lẻ (kể cả `< b`) không bao giờ thành thẻ; thẻ lạ bị bỏ nhưng giữ chữ bên trong.
    expect(sanitizePastedHtml('<p>1 < 2 và 3 > 2</p>')).toBe("<p>1 &lt; 2 và 3 > 2</p>");
    expect(sanitizePastedHtml('<div><span onclick="x()">Chữ</span></div>')).toBe("Chữ");
    expect(sanitizePastedHtml("")).toBe("");
    expect(sanitizePastedHtml("   ")).toBe("");
  });
});

describe("normalizeEmbedInput — URL xem thường → URL player privacy allowlist (P3-04)", () => {
  it("nhận watch/youtu.be/shorts/embed YouTube và trang Vimeo, trả URL chuẩn hoá", () => {
    const youtube = {
      provider: "youtube",
      id: "dQw4w9WgXcQ",
      src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    };
    expect(normalizeEmbedInput("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toEqual(youtube);
    expect(normalizeEmbedInput("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s")).toEqual(youtube);
    expect(normalizeEmbedInput("https://m.youtube.com/watch?v=dQw4w9WgXcQ")).toEqual(youtube);
    expect(normalizeEmbedInput("https://youtu.be/dQw4w9WgXcQ?t=10")).toEqual(youtube);
    expect(normalizeEmbedInput("https://youtube.com/shorts/dQw4w9WgXcQ/")).toEqual(youtube);
    expect(normalizeEmbedInput("https://www.youtube.com/embed/dQw4w9WgXcQ")).toEqual(youtube);
    expect(normalizeEmbedInput("  https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ  ")).toEqual(
      youtube,
    );

    expect(normalizeEmbedInput("https://vimeo.com/76979871")).toEqual({
      provider: "vimeo",
      id: "76979871",
      src: "https://player.vimeo.com/video/76979871",
    });
    expect(normalizeEmbedInput("https://www.vimeo.com/76979871/")).toEqual({
      provider: "vimeo",
      id: "76979871",
      src: "https://player.vimeo.com/video/76979871",
    });
    expect(normalizeEmbedInput("https://player.vimeo.com/video/76979871")).toEqual({
      provider: "vimeo",
      id: "76979871",
      src: "https://player.vimeo.com/video/76979871",
    });
  });

  it("từ chối URL lạ, sai protocol, có credential/port/query bẩn hoặc ID không hợp lệ", () => {
    const bad: unknown[] = [
      null,
      undefined,
      123,
      "",
      "   ",
      "dQw4w9WgXcQ",
      "https://example.com/watch?v=dQw4w9WgXcQ",
      "ftp://youtu.be/dQw4w9WgXcQ",
      "javascript:alert(1)",
      "https://user:pass@youtu.be/dQw4w9WgXcQ",
      "https://youtu.be:444/dQw4w9WgXcQ",
      "https://youtu.be/abc",
      "https://youtu.be/dQw4w9WgXcQ/extra",
      "https://www.youtube.com/channel/UC1234567890",
      "https://www.youtube.com/watch?v=abc",
      "https://www.youtube.com/watch",
      "https://www.youtube.com/live/dQw4w9WgXcQ",
      "https://vimeo.com/12345",
      "https://vimeo.com/abcdef",
      "https://vimeo.com/channels/76979871",
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1",
      "https://player.vimeo.com/video/76979871#t=1",
      "https://youtu.be/dQw4w9WgXcQ bad",
      `https://youtu.be/${"a".repeat(33)}`,
    ];
    for (const value of bad) {
      expect(normalizeEmbedInput(value), String(value)).toBeNull();
    }
  });
});

/* -------------------------------------------------------------------------- */
/* Zod strict payload autosave                                                */
/* -------------------------------------------------------------------------- */

describe("parseAutosaveStudioPostInput — Zod strict ở biên server (P3-04)", () => {
  const doc = { type: "doc", content: [{ type: "paragraph" }] };

  it("nhận đúng 5 trường nội dung, trim title/dek và bỏ trường vắng", () => {
    expect(
      parseAutosaveStudioPostInput({
        postId: `  ${POST_ID}  `,
        expectedVersion: 3,
        title: "  Tiêu đề mới  ",
        dek: "  Mô tả ngắn  ",
        contentJson: doc,
      }),
    ).toEqual({
      ok: true,
      value: {
        postId: POST_ID,
        expectedVersion: 3,
        title: "Tiêu đề mới",
        dek: "Mô tả ngắn",
        contentJson: doc,
      },
    });
    expect(
      parseAutosaveStudioPostInput({ postId: POST_ID, expectedVersion: 1, contentJson: doc }),
    ).toEqual({
      ok: true,
      value: { postId: POST_ID, expectedVersion: 1, contentJson: doc },
    });
  });

  it("từ chối mọi trường quyền/HTML lạ client gửi kèm (strict)", () => {
    const extras: Record<string, unknown> = {
      contentHtml: "<p>HTML thô</p>",
      status: "published",
      authorId: "u-khac",
      visibility: "private",
      publishedAt: "2026-01-01T00:00:00Z",
      slug: "slug-moi",
      noindex: false,
      editorId: "u-ed",
    };
    for (const [key, value] of Object.entries(extras)) {
      const result = parseAutosaveStudioPostInput({
        postId: POST_ID,
        expectedVersion: 1,
        contentJson: doc,
        [key]: value,
      });
      expect(result.ok, key).toBe(false);
      if (!result.ok) expect(result.message).toBe("Dữ liệu lưu bài không hợp lệ.");
    }
  });

  it("từ chối input không phải object, thiếu trường, postId/version sai, title/dek quá dài", () => {
    const cases: unknown[] = [
      null,
      undefined,
      "payload",
      [],
      {},
      { postId: "post-1", expectedVersion: 1, contentJson: doc },
      { postId: POST_ID, expectedVersion: 0, contentJson: doc },
      { postId: POST_ID, expectedVersion: -2, contentJson: doc },
      { postId: POST_ID, expectedVersion: 1.5, contentJson: doc },
      { postId: POST_ID, expectedVersion: "1", contentJson: doc },
      { postId: POST_ID, expectedVersion: 1_000_001, contentJson: doc },
      { postId: POST_ID, expectedVersion: 1 },
      { postId: POST_ID, expectedVersion: 1, contentJson: doc, title: "x".repeat(181) },
      { postId: POST_ID, expectedVersion: 1, contentJson: doc, dek: "x".repeat(301) },
      { postId: POST_ID, expectedVersion: 1, contentJson: doc, title: 123 },
      { postId: POST_ID, expectedVersion: 1, contentJson: doc, dek: null },
    ];
    for (const input of cases) {
      const result = parseAutosaveStudioPostInput(input);
      expect(result.ok, JSON.stringify(input)?.slice(0, 80)).toBe(false);
      if (!result.ok) expect(result.message.length).toBeGreaterThan(10);
    }
  });
});

/* -------------------------------------------------------------------------- */
/* View SSR: editor, preview, bảng bài có link Sửa                            */
/* -------------------------------------------------------------------------- */

const sampleDoc: TiptapDoc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Mở đầu" }] },
    {
      type: "paragraph",
      content: [{ type: "text", text: "Ba phút cho một tách matcha buổi sáng." }],
    },
  ],
};

const CATEGORY_ID = "33333333-3333-4333-8333-333333333333";
const AUTHOR_ID = "44444444-4444-4444-8444-444444444444";

function makeEditablePost(overrides: Partial<StudioEditablePost> = {}): StudioEditablePost {
  return {
    id: POST_ID,
    slug: "ba-phut-cho-mot-tach-matcha",
    title: "Ba phút cho một tách matcha",
    dek: "Một nghi thức nhỏ buổi sáng.",
    excerpt: "",
    status: "draft",
    visibility: "public",
    articleType: "explainer",
    contentJson: sampleDoc,
    contentVersion: 2,
    categoryId: CATEGORY_ID,
    categorySlug: "doi-song",
    categoryName: "Đời sống",
    authorId: AUTHOR_ID,
    authorName: "Tác Giả A",
    authorBio: "",
    updatedAtLabel: "20/12/2026 10:30",
    updatedAtIso: "2026-12-20T10:30:00+07:00",
    publishedAtIso: "",
    scheduledForIso: "",
    scheduledForLocal: "",
    seoTitle: "",
    seoDescription: "",
    focusKeyword: "",
    secondaryKeywords: [],
    canonicalUrl: "",
    noindex: false,
    keyTakeaways: [],
    sources: [],
    faq: [],
    coverMediaId: "",
    ogMediaId: "",
    cover: null,
    og: null,
    editHref: buildStudioPostEditHref(POST_ID),
    previewHref: buildStudioPostPreviewHref(POST_ID),
    ...overrides,
  };
}

const mediaList: StudioEditorMediaList = {
  ok: true,
  items: [
    {
      id: "m-1",
      url: "/illustrations/cover-ai.svg",
      width: 1600,
      height: 900,
      altText: "Minh hoạ AI",
      caption: "Ảnh mẫu",
      credit: "Matcha @ News",
      mimeType: "image/svg+xml",
    },
  ],
};

function makeWorkflowData(
  overrides: Partial<StudioPostWorkflowData> = {},
): StudioPostWorkflowData {
  return {
    ok: true,
    publishReady: false,
    blockingLabels: ["Meta description"],
    actions: [
      {
        action: "submit_review",
        label: "Gửi duyệt",
        description: "Gửi bài cho biên tập viên đọc và quyết định.",
        tone: "primary",
        requiresNote: false,
        requiresSchedule: false,
        confirm: false,
        disabled: false,
        disabledReason: "",
      },
    ],
    scheduledForLocal: "",
    canSaveRevision: true,
    canRestoreRevision: true,
    revisionsOk: true,
    revisions: [],
    feedback: null,
    feedbackOk: true,
    ...overrides,
  };
}

describe("StudioEditorView SSR (P3-04)", () => {
  it("một main/h1, link xem trước mở tab mới và danh sách bài, badge trạng thái, loader nạp lười", () => {
    const html = renderToStaticMarkup(<StudioEditorView post={makeEditablePost()} media={mediaList} />);
    expect(html.match(/<main\b/g) ?? []).toHaveLength(1);
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('id="main-content"');
    expect(html).toContain("Sửa bài viết");
    expect(html).toContain("Xem trước ↗");
    expect(html).toContain(`href="/studio/bai-viet/${POST_ID}/xem-truoc"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('href="/studio/bai-viet"');
    expect(html).toContain("← Danh sách bài viết");
    expect(html).toContain("Bản nháp");
    expect(html).toContain("Chuyên mục: Đời sống");
    expect(html).toContain("Tác giả: Tác Giả A");
    expect(html).toContain('<time dateTime="2026-12-20T10:30:00+07:00">20/12/2026 10:30</time>');
    expect(html).toContain("Ảnh chỉ");
    expect(html).toContain("thư viện media");
    // Loader client render fallback trạng thái khi SSR (chunk Tiptap không nằm trong HTML).
    expect(html).toContain("Đang tải trình soạn thảo…");
    expect(html).toContain('role="status"');
    expect(html).not.toContain("matchi-scene");
    expect(html).not.toContain("dangerouslySetInnerHTML");
  });

  it("thiếu chuyên mục/tác giả/ngày: hiển thị fallback rỗng trung thực, không bịa", () => {
    const html = renderToStaticMarkup(
      <StudioEditorView
        post={makeEditablePost({
          categoryName: null,
          authorName: null,
          updatedAtLabel: "—",
          updatedAtIso: "",
        })}
        media={{ ok: false, items: [] }}
      />,
    );
    expect(html).toContain("Chuyên mục: Chưa có chuyên mục");
    expect(html).toContain("Tác giả: —");
    expect(html).toContain("Cập nhật: —");
    expect(html).not.toContain("<time");
  });
});

describe("StudioPreviewView SSR (P3-04)", () => {
  function makePreview(overrides: Partial<StudioPreviewData> = {}): StudioPreviewData {
    const post = makeEditablePost();
    const compiled = compileTiptapContent(post.contentJson);
    return {
      post,
      html: compiled.html,
      toc: compiled.toc,
      readingMinutes: compiled.readingMinutes,
      wordCount: compiled.wordCount,
      ...overrides,
    };
  }

  it("một main/h1, ghi chú xem trước nội bộ, TOC khớp id, render HTML đã compile từ JSON", () => {
    const data = makePreview();
    const html = renderToStaticMarkup(<StudioPreviewView data={data} />);
    expect(html.match(/<main\b/g) ?? []).toHaveLength(1);
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('id="main-content"');
    expect(html).toContain("Ba phút cho một tách matcha");
    expect(html).toContain("Một nghi thức nhỏ buổi sáng.");
    expect(html).toContain(`href="/studio/bai-viet/${POST_ID}"`);
    expect(html).toContain("← Quay lại chỉnh sửa");
    expect(html).toContain('role="note"');
    expect(html).toContain("bản xem trước nội bộ");
    expect(html).toContain('aria-label="Mục lục bài viết"');
    expect(html).toContain('href="#mo-dau"');
    expect(html).toContain('<h2 id="mo-dau">Mở đầu</h2>');
    expect(html).toContain("Ba phút cho một tách matcha buổi sáng.");
    expect(html).toContain(`${data.wordCount} từ · ${data.readingMinutes} phút đọc`);
    expect(html).not.toContain("matchi-scene");
  });

  it("bài chưa có nội dung: thông báo rõ, không TOC, không bịa nội dung", () => {
    const html = renderToStaticMarkup(
      <StudioPreviewView
        data={makePreview({ html: "", toc: [], wordCount: 0, readingMinutes: 0 })}
      />,
    );
    expect(html).toContain("Bài viết chưa có nội dung nào để xem trước");
    expect(html).not.toContain('aria-label="Mục lục bài viết"');
    expect(html).toContain("0 từ · 0 phút đọc");
  });

  it("tiêu đề rỗng hiển thị fallback rõ ràng thay vì h1 trống", () => {
    const data = makePreview({ html: "", toc: [] });
    const html = renderToStaticMarkup(
      <StudioPreviewView data={{ ...data, post: { ...data.post, title: "   " } }} />,
    );
    expect(html).toContain("Bài viết chưa có tiêu đề");
    expect(html).not.toContain("<h1 class=\"max-w-[42ch] font-heading text-h1 text-ink\">   </h1>");
  });
});

describe("PostTable + buildStudioRecentPost — link Sửa theo quyền post:edit (P3-04)", () => {
  function makeRow(overrides: Partial<StudioRecentPostRow> = {}): StudioRecentPostRow {
    return {
      id: POST_ID,
      slug: "bai-nhap",
      title: "Bài nháp thật",
      status: "draft",
      visibility: "public",
      noindex: false,
      authorId: "u-ctv",
      authorName: "Cộng Tác Viên",
      categoryName: "Công nghệ",
      updatedAt: new Date("2026-12-20T03:30:00.000Z"),
      ...overrides,
    };
  }

  function makePost(overrides: Partial<StudioRecentPost> = {}): StudioRecentPost {
    return {
      id: POST_ID,
      title: "Bài nháp thật",
      status: "draft",
      categoryName: "Công nghệ",
      authorName: "Cộng Tác Viên",
      updatedAtLabel: "20/12/2026 10:30",
      updatedAtIso: "2026-12-20T10:30:00+07:00",
      href: null,
      ...overrides,
    };
  }

  it("buildStudioRecentPost gắn editHref theo quyền: contributor chỉ bài mình dạng draft/changes_requested, editor sửa mọi bài trừ archived, không actor thì bỏ key", () => {
    const editor = actor("editor", "u-ed");
    expect(buildStudioRecentPost(makeRow(), editor)).toMatchObject({
      editHref: `/studio/bai-viet/${POST_ID}`,
    });
    expect(
      buildStudioRecentPost(makeRow({ status: "published", authorId: "u-khac" }), editor),
    ).toMatchObject({ editHref: `/studio/bai-viet/${POST_ID}` });
    expect(
      buildStudioRecentPost(makeRow({ status: "archived" }), editor),
    ).toMatchObject({ editHref: null });

    const contributor = actor("contributor", "u-ctv");
    expect(buildStudioRecentPost(makeRow(), contributor)).toMatchObject({
      editHref: `/studio/bai-viet/${POST_ID}`,
    });
    expect(
      buildStudioRecentPost(makeRow({ status: "changes_requested" }), contributor),
    ).toMatchObject({ editHref: `/studio/bai-viet/${POST_ID}` });
    expect(
      buildStudioRecentPost(makeRow({ status: "in_review" }), contributor),
    ).toMatchObject({ editHref: null });
    expect(
      buildStudioRecentPost(makeRow({ authorId: "u-khac" }), contributor),
    ).toMatchObject({ editHref: null });

    const withoutActor = buildStudioRecentPost(makeRow());
    expect(withoutActor).not.toHaveProperty("editHref");
  });

  it("không có editHref nào → không có cột Thao tác; có editHref → cột Thao tác, link Sửa kèm aria-label, dòng khác hiện —", () => {
    const plainHtml = renderToStaticMarkup(<PostTable posts={[makePost()]} />);
    expect(plainHtml).not.toContain(">Thao tác</th>");
    expect(plainHtml).not.toContain(">Sửa</a>");
    expect(plainHtml).not.toContain("studio-table--wide");

    const html = renderToStaticMarkup(
      <PostTable
        posts={[
          makePost({
            title: "Bài sửa được",
            editHref: `/studio/bai-viet/${POST_ID}`,
          }),
          makePost({ id: "p-2", title: "Bài không sửa được", editHref: null }),
        ]}
        showAuthor
      />,
    );
    expect(html).toContain(">Thao tác</th>");
    expect(html).toContain("studio-table--wide");
    expect(html).toContain(`href="/studio/bai-viet/${POST_ID}"`);
    expect(html).toContain('aria-label="Sửa bài Bài sửa được"');
    expect(html).toContain(">Sửa</a>");
    expect(html).toContain(">Tác giả</th>");
    expect(html).toContain(">—</span>");

    const wideByAuthor = renderToStaticMarkup(
      <PostTable posts={[makePost()]} showAuthor />,
    );
    expect(wideByAuthor).toContain("studio-table--wide");
    expect(wideByAuthor).not.toContain(">Thao tác</th>");
  });
});

/* -------------------------------------------------------------------------- */
/* Route, guard và hợp đồng file                                              */
/* -------------------------------------------------------------------------- */

describe("Route sửa bài + xem trước Studio (P3-04)", () => {
  const editor = {
    id: "u-ed",
    email: "bien-tap@matchanews.example",
    profile: {
      id: "u-ed",
      role: "editor" as const,
      username: "bien_tap_mau",
      displayName: "Biên Tập Mẫu",
      slug: "bien-tap-mau",
    },
  };

  afterEach(() => {
    vi.resetModules();
    vi.doUnmock("@/features/auth/session");
    vi.doUnmock("@/features/studio/editor-queries");
    vi.doUnmock("next/navigation");
    vi.restoreAllMocks();
  });

  it("route sửa bài: UUID sai → notFound không gọi query; quyền không sửa (post null) → notFound", async () => {
    const calls: string[] = [];
    const notFoundSentinel = new Error("NEXT_NOT_FOUND");
    vi.resetModules();
    vi.doMock("@/features/auth/session", () => ({
      requireStudioUser: async () => editor,
      toAuthActor: (value: typeof editor) => ({ id: value.id, role: value.profile.role }),
    }));
    vi.doMock("@/features/studio/editor-queries", () => ({
      getStudioEditablePost: async () => {
        calls.push("editable");
        return null;
      },
      listStudioMediaOptions: async () => {
        calls.push("media");
        return { ok: true, items: [] };
      },
    }));
    vi.doMock("next/navigation", () => ({
      notFound: () => {
        calls.push("notFound");
        throw notFoundSentinel;
      },
      useRouter: () => ({ refresh: () => {} }),
    }));
    vi.doMock("@/features/studio/workflow-queries", () => ({
      getStudioPostWorkflowData: async () => {
        calls.push("workflow");
        return makeWorkflowData();
      },
    }));

    const page = await import("@/app/studio/bai-viet/[id]/page");
    expect(page.dynamic).toBe("force-dynamic");
    expect(page.generateMetadata()).toMatchObject({
      title: "Sửa bài viết · Studio",
      robots: { index: false, follow: false },
    });
    await expect(page.default({ params: Promise.resolve({ id: "post-1" }) })).rejects.toBe(
      notFoundSentinel,
    );
    expect(calls).toEqual(["notFound"]);

    calls.length = 0;
    await expect(
      page.default({ params: Promise.resolve({ id: POST_ID }) }),
    ).rejects.toBe(notFoundSentinel);
    expect(calls).toEqual(["editable", "notFound"]);
  });

  it("route sửa bài: gọi editable rồi media tuần tự, render StudioEditorView; route xem trước gọi getStudioPreviewData", async () => {
    const calls: string[] = [];
    const post = makeEditablePost();
    const previewData: StudioPreviewData = {
      post,
      html: "<h2 id=\"mo-dau\">Mở đầu</h2><p>Ba phút cho một tách matcha buổi sáng.</p>",
      toc: [{ id: "mo-dau", text: "Mở đầu", level: 2 }],
      readingMinutes: 1,
      wordCount: 10,
    };
    vi.resetModules();
    vi.doMock("@/features/auth/session", () => ({
      requireStudioUser: async () => editor,
      toAuthActor: (value: typeof editor) => ({ id: value.id, role: value.profile.role }),
    }));
    vi.doMock("@/features/studio/editor-queries", () => ({
      getStudioEditablePost: async (actorArg: AuthActor, id: string) => {
        calls.push(`editable:${actorArg.role}:${id}`);
        return post;
      },
      listStudioMediaOptions: async (actorArg: AuthActor) => {
        calls.push(`media:${actorArg.role}`);
        return mediaList;
      },
      getStudioPreviewData: async (actorArg: AuthActor, id: string) => {
        calls.push(`preview:${actorArg.role}:${id}`);
        return previewData;
      },
    }));
    vi.doMock("next/navigation", () => ({
      notFound: () => {
        throw new Error("NEXT_NOT_FOUND");
      },
      useRouter: () => ({ refresh: () => {} }),
    }));
    vi.doMock("@/features/studio/workflow-queries", () => ({
      getStudioPostWorkflowData: async (actorArg: AuthActor, postArg: StudioEditablePost) => {
        calls.push(`workflow:${actorArg.role}:${postArg.id}`);
        return makeWorkflowData();
      },
    }));

    const editPage = await import("@/app/studio/bai-viet/[id]/page");
    const editHtml = renderToStaticMarkup(
      await editPage.default({ params: Promise.resolve({ id: POST_ID }) }),
    );
    expect(calls).toEqual([
      `editable:editor:${POST_ID}`,
      "media:editor",
      `workflow:editor:${POST_ID}`,
    ]);
    expect(editHtml).toContain("Sửa bài viết");
    expect(editHtml).toContain("Đang tải trình soạn thảo…");
    expect(editHtml).toContain("Xuất bản &amp; phiên bản");
    expect(editHtml).toContain("Gửi duyệt");

    calls.length = 0;
    const previewPage = await import("@/app/studio/bai-viet/[id]/xem-truoc/page");
    expect(previewPage.dynamic).toBe("force-dynamic");
    expect(previewPage.generateMetadata()).toMatchObject({
      title: "Xem trước bài viết · Studio",
      robots: { index: false, follow: false },
    });
    const previewHtml = renderToStaticMarkup(
      await previewPage.default({ params: Promise.resolve({ id: POST_ID }) }),
    );
    expect(calls).toEqual([`preview:editor:${POST_ID}`]);
    expect(previewHtml).toContain("Mở đầu");
    expect(previewHtml).toContain("Bản xem trước nội bộ");
  });

  it("route xem trước: id sai hoặc không có dữ liệu (không đủ quyền) → notFound", async () => {
    const calls: string[] = [];
    const notFoundSentinel = new Error("NEXT_NOT_FOUND");
    vi.resetModules();
    vi.doMock("@/features/auth/session", () => ({
      requireStudioUser: async () => editor,
      toAuthActor: (value: typeof editor) => ({ id: value.id, role: value.profile.role }),
    }));
    vi.doMock("@/features/studio/editor-queries", () => ({
      getStudioPreviewData: async () => {
        calls.push("preview");
        return null;
      },
    }));
    vi.doMock("next/navigation", () => ({
      notFound: () => {
        calls.push("notFound");
        throw notFoundSentinel;
      },
      useRouter: () => ({ refresh: () => {} }),
    }));
    const page = await import("@/app/studio/bai-viet/[id]/xem-truoc/page");
    await expect(page.default({ params: Promise.resolve({ id: "bad" }) })).rejects.toBe(
      notFoundSentinel,
    );
    expect(calls).toEqual(["notFound"]);
    calls.length = 0;
    await expect(
      page.default({ params: Promise.resolve({ id: POST_ID }) }),
    ).rejects.toBe(notFoundSentinel);
    expect(calls).toEqual(["preview", "notFound"]);
  });

  it("contract file: route động/guard 2 lớp/không use client; action use server; client leaf không kéo DB; CSS chỉ token", () => {
    for (const [file, queryCall] of [
      ["page.tsx", "getStudioEditablePost"],
      ["xem-truoc/page.tsx", "getStudioPreviewData"],
    ] as const) {
      const source = read("src", "app", "studio", "bai-viet", "[id]", ...file.split("/"));
      expect(source, file).toContain('export const dynamic = "force-dynamic"');
      expect(source, file).toContain("await requireStudioUser()");
      expect(source, file).toContain('requireStudioSection("posts")');
      expect(source, file).toContain("toAuthActor(user)");
      expect(source, file).toContain("guardStudioSection(actor, section.key)");
      expect(source, file).toContain("isStudioPostId(id)");
      expect(source, file).toContain("notFound()");
      expect(source, file).toContain(queryCall);
      expect(source, file).not.toContain('"use client"');
      expect(source, file).not.toContain("getSession(");
      expect(source, file).not.toContain("searchParams");
      expect(source, file).not.toContain("StudioPlaceholderView");
    }
    const editRoute = read("src", "app", "studio", "bai-viet", "[id]", "page.tsx");
    expect(editRoute).toContain("getStudioEditablePost");
    expect(editRoute).toContain("listStudioMediaOptions");
    expect(editRoute).toContain("<StudioEditorView");
    const previewRoute = read("src", "app", "studio", "bai-viet", "[id]", "xem-truoc", "page.tsx");
    expect(previewRoute).toContain("<StudioPreviewView");

    const actionSource = read("src", "features", "studio", "editor-actions.ts");
    expect(actionSource.startsWith('"use server";')).toBe(true);
    expect(actionSource).toContain("requireStudioUser()");
    expect(actionSource).toContain('can(actor, "post:create")');
    expect(actionSource).toContain("parseAutosaveStudioPostInput");
    expect(actionSource).toContain("saveStudioPostDraft");
    expect(actionSource).not.toContain("getSession(");
    expect(actionSource).not.toContain("service_role");

    for (const file of ["editor-client.tsx", "editor-loader.tsx", "editor-toolbar.tsx", "editor-dialogs.tsx", "seo-panel.tsx", "seo-preview.tsx", "workflow-panel.tsx", "workflow-action-controls.tsx", "review-item-actions.tsx"]) {
      const source = read("src", "features", "studio", file);
      expect(source.startsWith('"use client";'), file).toBe(true);
      expect(source, file).not.toMatch(/from\s+["']@\/db|@\/lib\/supabase|@\/features\/auth\/session/);
      expect(source, file).not.toContain("new Date(");
      expect(source, file).not.toContain("getSession(");
      expect(source, file).not.toContain('from "@/features/seo');
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/);
    }

    const seoPanelSource = read("src", "features", "studio", "seo-panel.tsx");
    expect(seoPanelSource).toContain("saveStudioSeoAction");
    expect(seoPanelSource).toContain("evaluateSeoChecklist");
    expect(seoPanelSource).toContain("useDeferredValue(contentJson)");
    expect(seoPanelSource).not.toMatch(/\bstatus\s*:/);
    expect(seoPanelSource).not.toContain("authorId:");

    const seoActionSource = read("src", "features", "studio", "seo-actions.ts");
    expect(seoActionSource.startsWith('"use server";')).toBe(true);
    expect(seoActionSource).toContain("requireStudioUser()");
    expect(seoActionSource).toContain("parseStudioSeoInput");
    expect(seoActionSource).toContain("saveStudioPostSeo");
    expect(seoActionSource).not.toContain("getSession(");
    expect(seoActionSource).not.toContain("service_role");

    for (const file of ["seo-model.ts", "seo-schemas.ts", "seo-mutations.ts", "seo-actions.ts"]) {
      const source = read("src", "features", "studio", file);
      expect(source, file).not.toContain('"use client"');
      expect(source, file).not.toContain("new Date(");
      expect(source, file).not.toContain("getSession(");
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/);
    }
    const loaderSource = read("src", "features", "studio", "editor-loader.tsx");
    expect(loaderSource).toContain("next/dynamic");
    expect(loaderSource).toContain("ssr: false");
    expect(loaderSource).toContain("Đang tải trình soạn thảo…");

    const clientSource = read("src", "features", "studio", "editor-client.tsx");
    expect(clientSource).toContain("autosaveStudioPostAction");
    expect(clientSource).toContain("STUDIO_EDITOR_AUTOSAVE_DELAY_MS");
    expect(clientSource).toContain("sanitizeEditorDoc(editor.getJSON())");
    expect(clientSource).toContain("expectedVersion");
    expect(clientSource).toContain("beforeunload");
    expect(clientSource).toContain("clipboardHasImage");
    expect(clientSource).not.toMatch(/contentHtml\s*:/);
    expect(clientSource).not.toContain("dangerouslySetInnerHTML");

    for (const file of ["editor-view.tsx", "preview-view.tsx", "editor-model.ts", "editor-schemas.ts", "editor-extensions.ts"]) {
      const source = read("src", "features", "studio", file);
      expect(source, file).not.toContain('"use client"');
      expect(source, file).not.toContain("new Date(");
      expect(source, file).not.toContain("getSession(");
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/);
    }
    for (const file of ["editor-queries.ts", "editor-mutations.ts", "editor-actions.ts"]) {
      const source = read("src", "features", "studio", file);
      expect(source, file).not.toContain('"use client"');
      expect(source, file).not.toContain("new Date(");
      expect(source, file).not.toContain("getSession(");
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/);
    }
    for (const file of [
      "workflow-model.ts",
      "workflow-schemas.ts",
      "workflow-mutations.ts",
      "workflow-actions.ts",
      "workflow-queries.ts",
      "review-view.tsx",
    ]) {
      const source = read("src", "features", "studio", file);
      expect(source, file).not.toContain('"use client"');
      expect(source, file).not.toContain("new Date(");
      expect(source, file).not.toContain("getSession(");
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/);
    }
    const workflowActionSource = read("src", "features", "studio", "workflow-actions.ts");
    expect(workflowActionSource.startsWith('"use server";')).toBe(true);
    expect(workflowActionSource).toContain("requireStudioUser()");
    expect(workflowActionSource).toContain("parseStudioWorkflowInput");
    expect(workflowActionSource).toContain("executeStudioWorkflow");
    expect(workflowActionSource).not.toContain("service_role");

    const css = read("src", "styles", "studio.css");
    expect(css).toContain(".studio-editor-workspace");
    expect(css).toContain(".studio-editor-surface");
    expect(css).toContain(".studio-editor-media-item");
    expect(css).toContain(".studio-preview-layout");
    expect(css).toContain(".studio-seo");
    expect(css).toContain(".studio-seo-checklist__list");
    expect(css).toContain(".studio-seo-preview");
    expect(css).toContain(".studio-seo-og");
    expect(css).toContain(".studio-workflow");
    expect(css).toContain(".studio-workflow-revisions");
    expect(css).toContain(".studio-review-tab");
    expect(css).toContain(".studio-review-card");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\brgba?\(/);
    expect(css).not.toMatch(/\bhsla?\(/);
    expect(css).not.toMatch(/\b\d+(?:\.\d+)?m?s\b/);
    expect(css).not.toMatch(/\.\.\/|https?:\/\//);
  });
});
