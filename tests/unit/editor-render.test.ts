import { describe, expect, it } from "vitest";
import { renderTiptapDoc } from "@/lib/editor/render";
import type { TiptapDoc, TiptapNode } from "@/lib/editor/types";

const text = (value: string, marks?: TiptapNode["marks"]): TiptapNode => ({
  type: "text",
  text: value,
  ...(marks ? { marks } : {}),
});

const paragraph = (...content: TiptapNode[]): TiptapNode => ({
  type: "paragraph",
  content,
});

const doc = (...content: TiptapNode[]): TiptapDoc => ({ type: "doc", content });

describe("renderTiptapDoc — basic blocks", () => {
  it("renders paragraphs, headings with ids and builds matching TOC", () => {
    const result = renderTiptapDoc(
      doc(
        { type: "heading", attrs: { level: 2 }, content: [text("Tổng quan")] },
        paragraph(text("Đoạn mở đầu.")),
        { type: "heading", attrs: { level: 3 }, content: [text("Tổng quan")] },
        { type: "heading", attrs: { level: 4 }, content: [text("Chi tiết")] },
      ),
    );
    expect(result.html).toContain('<h2 id="tong-quan">Tổng quan</h2>');
    expect(result.html).toContain('<h3 id="tong-quan-2">Tổng quan</h3>');
    expect(result.html).toContain('<h4 id="chi-tiet">Chi tiết</h4>');
    expect(result.toc).toEqual([
      { id: "tong-quan", text: "Tổng quan", level: 2 },
      { id: "tong-quan-2", text: "Tổng quan", level: 3 },
      { id: "chi-tiet", text: "Chi tiết", level: 4 },
    ]);
    for (const entry of result.toc) {
      expect(result.html).toContain(`id="${entry.id}"`);
    }
  });

  it("uses a muc-N fallback id for headings with no ASCII letters", () => {
    const result = renderTiptapDoc(
      doc({ type: "heading", attrs: { level: 2 }, content: [text("😀✨")] }),
    );
    expect(result.html).toContain('<h2 id="muc-1">😀✨</h2>');
    expect(result.toc).toEqual([{ id: "muc-1", text: "😀✨", level: 2 }]);
  });

  it("renders invalid heading levels as paragraphs and excludes them from TOC", () => {
    const result = renderTiptapDoc(
      doc({ type: "heading", attrs: { level: 1 }, content: [text("Không hợp lệ")] }),
    );
    expect(result.html).toBe("<p>Không hợp lệ</p>");
    expect(result.toc).toEqual([]);
  });

  it("renders marks in a deterministic order (link outermost)", () => {
    const result = renderTiptapDoc(
      doc(
        paragraph(
          text("đọc thêm", [
            { type: "bold" },
            { type: "link", attrs: { href: "https://example.com/bai-viet" } },
          ]),
        ),
      ),
    );
    expect(result.html).toBe(
      '<p><a href="https://example.com/bai-viet" target="_blank" rel="noopener noreferrer"><strong>đọc thêm</strong></a></p>',
    );
  });

  it("supports internal, mailto, external links and basic marks", () => {
    const result = renderTiptapDoc(
      doc(
        paragraph(
          text("nội bộ", [{ type: "link", attrs: { href: "/bai-viet/abc" } }]),
          text(" "),
          text("email", [{ type: "link", attrs: { href: "mailto:hi@example.com" } }]),
          text(" "),
          text("nghiêng", [{ type: "italic" }]),
          text(" "),
          text("gạch", [{ type: "strike" }]),
          text(" "),
          text("code", [{ type: "code" }]),
        ),
      ),
    );
    expect(result.html).toContain('<a href="/bai-viet/abc">nội bộ</a>');
    expect(result.html).toContain('<a href="mailto:hi@example.com">email</a>');
    expect(result.html).toContain("<em>nghiêng</em>");
    expect(result.html).toContain("<s>gạch</s>");
    expect(result.html).toContain("<code>code</code>");
  });

  it("renders lists, ordered start, blockquote, hardBreak, hr and codeBlock", () => {
    const result = renderTiptapDoc(
      doc(
        {
          type: "bulletList",
          content: [{ type: "listItem", content: [paragraph(text("Một"))] }],
        },
        {
          type: "orderedList",
          attrs: { start: 3 },
          content: [{ type: "listItem", content: [paragraph(text("Ba"))] }],
        },
        { type: "blockquote", content: [paragraph(text("Trích dẫn"))] },
        paragraph(text("Dòng 1"), { type: "hardBreak" }, text("Dòng 2")),
        { type: "horizontalRule" },
        {
          type: "codeBlock",
          attrs: { language: "ts" },
          content: [text('const a = "<b>";')],
        },
      ),
    );
    expect(result.html).toContain("<ul><li><p>Một</p></li></ul>");
    expect(result.html).toContain('<ol start="3"><li><p>Ba</p></li></ol>');
    expect(result.html).toContain("<blockquote><p>Trích dẫn</p></blockquote>");
    expect(result.html).toContain("<p>Dòng 1<br />Dòng 2</p>");
    expect(result.html).toContain("<hr />");
    expect(result.html).toContain(
      '<pre><code class="language-ts">const a = &quot;&lt;b&gt;&quot;;</code></pre>',
    );
  });

  it("drops an invalid codeBlock language class", () => {
    const result = renderTiptapDoc(
      doc({
        type: "codeBlock",
        attrs: { language: 'js" onclick="alert(1)' },
        content: [text("x")],
      }),
    );
    expect(result.html).toBe("<pre><code>x</code></pre>");
  });
});

describe("renderTiptapDoc — tables, callouts, embed, source, image", () => {
  it("renders tables with header scope and safe colspan/rowspan", () => {
    const result = renderTiptapDoc(
      doc({
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [
              { type: "tableHeader", content: [paragraph(text("Hạng"))] },
              { type: "tableHeader", content: [paragraph(text("Tên"))] },
            ],
          },
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                attrs: { colspan: 2, rowspan: 99 },
                content: [paragraph(text("Gộp"))],
              },
            ],
          },
        ],
      }),
    );
    expect(result.html).toContain('<div class="prose-table"><table>');
    expect(result.html).toContain('<th scope="col"><p>Hạng</p></th>');
    expect(result.html).toContain('<td colspan="2"><p>Gộp</p></td>');
    expect(result.html).not.toContain("rowspan");
  });

  it("renders callout with allowlisted tone and escaped title", () => {
    const result = renderTiptapDoc(
      doc({
        type: "callout",
        attrs: { tone: "warning", title: 'Lưu ý <b>"quan trọng"</b>' },
        content: [paragraph(text("Nội dung"))],
      }),
    );
    expect(result.html).toBe(
      '<aside class="callout callout--warning" role="note"><p class="callout__title">Lưu ý &lt;b&gt;&quot;quan trọng&quot;&lt;/b&gt;</p><p>Nội dung</p></aside>',
    );
  });

  it("falls back to tone note for unknown callout tones", () => {
    const result = renderTiptapDoc(
      doc({ type: "callout", attrs: { tone: "danger" }, content: [paragraph(text("x"))] }),
    );
    expect(result.html).toContain('class="callout callout--note"');
  });

  it("renders sidenote", () => {
    const result = renderTiptapDoc(
      doc({ type: "sidenote", content: [paragraph(text("Ghi chú"))] }),
    );
    expect(result.html).toBe('<aside class="sidenote"><p>Ghi chú</p></aside>');
  });

  it("only embeds YouTube privacy-enhanced and Vimeo player over https", () => {
    const allowed = renderTiptapDoc(
      doc(
        {
          type: "embed",
          attrs: {
            src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
            title: 'Clip "hay"',
          },
        },
        { type: "embed", attrs: { src: "https://player.vimeo.com/video/123456789" } },
      ),
    );
    expect(allowed.html).toContain(
      '<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="Clip &quot;hay&quot;"',
    );
    expect(allowed.html).toContain(
      '<iframe src="https://player.vimeo.com/video/123456789" title="Video minh hoạ"',
    );
    expect(allowed.html).toContain("allowfullscreen");

    const rejected = renderTiptapDoc(
      doc(
        { type: "embed", attrs: { src: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" } },
        { type: "embed", attrs: { src: "http://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" } },
        { type: "embed", attrs: { src: "https://evil.example/embed/abc" } },
        {
          type: "embed",
          attrs: { src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&x=<y>" },
        },
      ),
    );
    expect(rejected.html).toBe("");
  });

  it("renders source references with nofollow, drops unsafe ones", () => {
    const result = renderTiptapDoc(
      doc(
        paragraph(
          text("Số liệu mới"),
          { type: "source", attrs: { href: "https://example.com/bao-cao", label: "1" } },
          { type: "source", attrs: { href: "javascript:alert(1)", label: "2" } },
        ),
      ),
    );
    expect(result.html).toContain(
      '<sup class="source-ref"><a href="https://example.com/bao-cao" target="_blank" rel="noopener noreferrer nofollow">[1]</a></sup>',
    );
    expect(result.html).not.toContain("javascript:");
    expect(result.html).not.toContain("[2]");
  });

  it("renders a figure with caption and credit, escaping everything", () => {
    const result = renderTiptapDoc(
      doc({
        type: "image",
        attrs: {
          src: "https://cdn.example.com/anh.webp?w=800&q=80",
          alt: 'Ảnh "minh hoạ" <script>',
          width: 800,
          height: 450,
          caption: "Chú thích <b>",
          credit: "Ảnh: Matchi & bạn",
        },
      }),
      { allowedImageHosts: ["cdn.example.com"] },
    );
    expect(result.html).toContain(
      '<figure class="prose-figure"><img src="https://cdn.example.com/anh.webp?w=800&amp;q=80" alt="Ảnh &quot;minh hoạ&quot; &lt;script&gt;" loading="lazy" decoding="async" width="800" height="450" />',
    );
    expect(result.html).toContain(
      '<figcaption>Chú thích &lt;b&gt; <span class="prose-credit">Ảnh: Matchi &amp; bạn</span></figcaption>',
    );
    expect(result.html).not.toContain("<script>");
    expect(result.html).not.toContain("<b>");
  });

  it("supports decorative images with empty alt and rejects missing alt or disallowed hosts", () => {
    const decorative = renderTiptapDoc(
      doc({ type: "image", attrs: { src: "/images/pattern.svg", alt: "", decorative: true } }),
    );
    expect(decorative.html).toContain('alt=""');

    const missingAlt = renderTiptapDoc(
      doc({ type: "image", attrs: { src: "/images/a.webp", alt: "   " } }),
    );
    expect(missingAlt.html).toBe("");

    const disallowedHost = renderTiptapDoc(
      doc({ type: "image", attrs: { src: "https://evil.example/a.webp", alt: "x" } }),
      { allowedImageHosts: ["cdn.example.com"] },
    );
    expect(disallowedHost.html).toBe("");
  });
});

describe("renderTiptapDoc — XSS defence", () => {
  const attackDoc = doc(
    paragraph(
      text("<script>alert('xss')</script>"),
      text("<img src=x onerror=alert(1)>"),
      text("click", [{ type: "link", attrs: { href: "javascript:alert(1)" } }]),
      text("data", [{ type: "link", attrs: { href: "data:text/html,<script>alert(1)</script>" } }]),
      text("vb", [{ type: "link", attrs: { href: "vbscript:msgbox(1)" } }]),
      text("quote", [{ type: "link", attrs: { href: 'https://example.com/" onclick="alert(1)' } }]),
      text("unknown mark", [{ type: "textAlign", attrs: { align: "left" } }]),
      text(' dấu "nháy" & <b>'),
    ),
    { type: "script", content: [text("alert('raw script node')")] },
    { type: "style", content: [text("body{display:none}")] },
    { type: "iframe", attrs: { src: "https://evil.example" } },
    { type: "rawHtml", attrs: { html: "<script>alert(1)</script>" } },
    { type: "object", attrs: { data: "https://evil.example/x.swf" } },
    { type: "form", content: [paragraph(text("spam"))] },
  );

  const { html } = renderTiptapDoc(attackDoc);

  it("never emits script/style/iframe/object/form/rawHtml tags", () => {
    expect(html).not.toMatch(/<(script|style|iframe|object|embed|form|meta|link)\b/i);
    expect(html).not.toContain("raw script node");
    expect(html).not.toContain("display:none");
    expect(html).not.toContain("spam");
  });

  it("escapes raw HTML in text nodes", () => {
    expect(html).toContain("&lt;script&gt;alert(&#39;xss&#39;)&lt;/script&gt;");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("<img src=x");
  });

  it("drops dangerous URL schemes but keeps the link text", () => {
    expect(html).not.toMatch(/javascript:/i);
    expect(html).not.toMatch(/data:text\/html/i);
    expect(html).not.toMatch(/vbscript:/i);
    expect(html).toContain("click");
    expect(html).toContain("data");
  });

  it("escapes quotes and ampersands so attributes cannot be broken out of", () => {
    expect(html).not.toMatch(/\sonclick="/i);
    expect(html).toContain("&quot;");
    expect(html).toContain("&amp;");
    expect(html).not.toContain("<b>");
  });

  it("ignores unknown marks while keeping text", () => {
    expect(html).toContain("unknown mark");
    expect(html).not.toContain("textAlign");
    expect(html).not.toContain("text-align");
  });

  it("returns empty for a non-doc root and tolerates deep nesting", () => {
    expect(renderTiptapDoc({ type: "paragraph", content: [text("x")] }).html).toBe("");

    let nested: TiptapNode = paragraph(text("sâu"));
    for (let i = 0; i < 60; i += 1) {
      nested = { type: "blockquote", content: [nested] };
    }
    const result = renderTiptapDoc(doc(nested));
    expect(result.html).not.toContain("sâu");
    expect(result.html.length).toBeLessThan(2000);
  });
});
