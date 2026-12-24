#!/usr/bin/env node
/**
 * Kiểm tra tiếp cận tự động cho /lab và trang chủ / trên HTML đã build
 * (P1-09, mở rộng ở P2-04).
 * Chạy: pnpm build && pnpm audit:a11y
 *
 * axe-core chạy trong jsdom (không cần trình duyệt). jsdom thiếu layout/canvas nên
 * hai luật phụ thuộc canvas (color-contrast, label-content-name-mismatch) luôn nằm
 * ở "incomplete" — phần màu đã được tests/unit/token-contrast.test.ts kiểm trực
 * tiếp từ tokens.css, còn tên nút/label kiểm ở tests/unit/ui-kit.test.tsx. QA
 * trình duyệt thật (phím, focus, responsive, dark mode) vẫn thuộc checklist thủ
 * công và Playwright ở Phase 5.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import axe from "axe-core";
import { JSDOM, VirtualConsole } from "jsdom";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Tìm HTML đã build của các bài viết tĩnh (SSG từ `generateStaticParams`).
 * CI staging không có DB nên không có file nào — bỏ qua; máy có dữ liệu sẽ audit đủ.
 */
function collectArticleHtml(dir) {
  if (!existsSync(dir)) return [];
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...collectArticleHtml(full));
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      found.push(full);
    }
  }
  return found.sort();
}

const articlePages = collectArticleHtml(path.join(root, ".next", "server", "app", "bai-viet")).map(
  (htmlPath) => {
    const slug = path
      .relative(path.join(root, ".next", "server", "app", "bai-viet"), htmlPath)
      .replace(/\.html$/, "")
      .split(path.sep)
      .join("/");
    return {
      label: `/bai-viet/${slug}`,
      htmlPath,
      url: `http://localhost/bai-viet/${slug}`,
      titlePrefix: "",
      titleDetail: "trang bài viết cần có <title>",
      // Build local/CI là non-production → noindex, nofollow. Production chỉ chấp nhận
      // index,follow hoặc noindex,follow (bài mẫu/bài bị đánh dấu noindex).
      expectedRobots:
        process.env.NEXT_PUBLIC_SITE_ENV === "production"
          ? ["index, follow", "noindex, follow"]
          : ["noindex, nofollow"],
      extraStructural(document) {
        const jsonLdNode = document.querySelector('script[type="application/ld+json"]');
        let graph = [];
        try {
          const parsed = JSON.parse(jsonLdNode?.textContent ?? "{}");
          graph = Array.isArray(parsed["@graph"]) ? parsed["@graph"] : [];
        } catch {
          graph = [];
        }
        const types = graph.map((node) => String(node["@type"] ?? ""));
        const hasType = (type) => types.includes(type);
        return [
          {
            id: "article-main-id",
            ok: document.querySelector("main#main-content") !== null,
            detail: 'trang bài viết cần <main id="main-content"> cho skip link',
          },
          {
            id: "article-layout",
            ok:
              document.querySelector(".article-layout") !== null &&
              document.querySelector('[aria-label="Chia sẻ và lưu bài"]') !== null &&
              document.querySelector('[role="group"][aria-label="Chia sẻ bài viết"]') !== null,
            detail: "trang bài viết cần lưới đọc, ray chia sẻ/lưu và nhóm chia sẻ",
          },
          {
            id: "article-progress",
            ok: document.querySelector('.reading-progress[aria-hidden="true"]') !== null,
            detail: "trang bài viết cần thanh tiến độ đọc aria-hidden",
          },
          {
            id: "article-jsonld",
            ok:
              (hasType("NewsArticle") || hasType("BlogPosting")) &&
              hasType("Person") &&
              hasType("ImageObject") &&
              hasType("BreadcrumbList") &&
              hasType("Organization"),
            detail:
              "JSON-LD bài viết cần NewsArticle/BlogPosting, Person, ImageObject, BreadcrumbList, Organization",
          },
        ];
      },
    };
  },
);

const pages = [
  {
    label: "/lab",
    htmlPath: path.join(root, ".next", "server", "app", "lab.html"),
    url: "http://localhost/lab",
    titlePrefix: "Lab",
    titleDetail: "title phải bắt đầu bằng “Lab”",
  },
  {
    label: "/",
    htmlPath: path.join(root, ".next", "server", "app", "index.html"),
    url: "http://localhost/",
    titlePrefix: "Matcha @ News",
    titleDetail: "title phải bắt đầu bằng “Matcha @ News”",
    extraStructural(document) {
      const jsonLdNode = document.querySelector('script[type="application/ld+json"]');
      let graph = [];
      try {
        const parsed = JSON.parse(jsonLdNode?.textContent ?? "{}");
        graph = Array.isArray(parsed["@graph"]) ? parsed["@graph"] : [];
      } catch {
        graph = [];
      }
      const types = graph.map((node) => JSON.stringify(node["@type"] ?? ""));
      const hasType = (type) => types.some((entry) => entry.includes(`"${type}"`));
      return [
        {
          id: "home-main-id",
          ok: document.querySelector("main#main-content") !== null,
          detail: 'trang chủ cần <main id="main-content"> cho skip link',
        },
        {
          id: "home-sections",
          ok: ["dang-duoc-nhac-nhieu", "bai-moi", "chu-de", "ban-tin"].every(
            (id) => document.getElementById(id) !== null,
          ),
          detail: "trang chủ cần đủ section xu hướng, bài mới, chủ đề và bản tin",
        },
        {
          id: "home-newsletter",
          ok: document.querySelector('#ban-tin input[type="email"]') !== null,
          detail: "trang chủ cần form đăng ký bản tin có ô email",
        },
        {
          id: "home-jsonld",
          ok:
            hasType("Organization") &&
            hasType("WebSite") &&
            hasType("CollectionPage") &&
            !types.some((entry) => /"(?:News)?Article"|"BlogPosting"/.test(entry)),
          detail:
            "JSON-LD trang chủ cần Organization, WebSite, CollectionPage và không đánh dấu Article",
        },
      ];
    },
  },
  ...articlePages,
];

const blockingImpacts = new Set(["serious", "critical"]);
let failed = false;

for (const page of pages) {
  if (!existsSync(page.htmlPath)) {
    console.error(
      `Không tìm thấy ${path.relative(root, page.htmlPath)} — chạy \`pnpm build\` trước rồi thử lại.`,
    );
    process.exit(1);
  }

  const html = readFileSync(page.htmlPath, "utf8");
  const virtualConsole = new VirtualConsole();
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    pretendToBeVisual: true,
    url: page.url,
    virtualConsole,
  });
  const { window } = dom;
  const { document } = window;

  // jsdom không có layout: axe gọi elementFromPoint để phát hiện dialog đang mở.
  // Trả null là trạng thái "không có lớp phủ" an toàn cho HTML tĩnh.
  document.elementFromPoint = () => null;

  window.eval(axe.source);
  const results = await window.axe.run(document, {
    resultTypes: ["violations", "passes", "incomplete"],
  });

  const violations = results.violations.filter((violation) =>
    blockingImpacts.has(violation.impact ?? ""),
  );
  const softerViolations = results.violations.filter(
    (violation) => !blockingImpacts.has(violation.impact ?? ""),
  );

  const robotsContent =
    document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "";
  const expectedRobots = page.expectedRobots ?? ["noindex, nofollow"];
  const structural = [
    {
      id: "robots-noindex",
      ok: expectedRobots.includes(robotsContent),
      detail: `meta robots phải là ${expectedRobots.join(" hoặc ")}`,
    },
    {
      id: "single-main",
      ok: document.querySelectorAll("main").length === 1,
      detail: "cần đúng một landmark <main>",
    },
    {
      id: "single-h1",
      ok: document.querySelectorAll("h1").length === 1,
      detail: "cần đúng một <h1>",
    },
    {
      id: "page-title",
      ok:
        page.titlePrefix === ""
          ? document.title.trim().length > 0
          : document.title.startsWith(page.titlePrefix),
      detail: page.titleDetail,
    },
    {
      id: "lang-vi",
      ok: document.documentElement.lang === "vi",
      detail: "html lang phải là vi",
    },
    ...(page.extraStructural?.(document) ?? []),
  ];

  const incomplete = results.incomplete.map((item) => `${item.id}:${item.nodes.length}`);
  console.log(
    `${page.label} a11y — axe pass ${results.passes.length}, violations ${results.violations.length} ` +
      `(serious/critical ${violations.length}), incomplete ${results.incomplete.length} ` +
      `[${incomplete.join(", ")}]`,
  );

  for (const item of structural) {
    if (!item.ok) console.error(`✗ ${item.id}: ${item.detail}`);
  }

  for (const violation of softerViolations) {
    console.warn(
      `! ${violation.impact ?? "unknown"} · ${violation.id} (${violation.nodes.length} node) — ${violation.help}`,
    );
  }

  for (const violation of violations) {
    console.error(
      `✗ ${violation.impact} · ${violation.id} (${violation.nodes.length} node) — ${violation.help}`,
    );
    for (const node of violation.nodes.slice(0, 5)) {
      console.error(`    ${node.target.join(" ")} :: ${node.failureSummary ?? ""}`);
    }
  }

  if (violations.length > 0 || structural.some((item) => !item.ok)) {
    failed = true;
  }

  dom.window.close();
}

if (failed) {
  console.error(
    "A11y audit thất bại: sửa các mục ✗ ở trên rồi chạy lại `pnpm build && pnpm audit:a11y`.",
  );
  process.exit(1);
}

console.log("A11y audit đạt: 0 lỗi serious/critical, cấu trúc trang hợp lệ.");
