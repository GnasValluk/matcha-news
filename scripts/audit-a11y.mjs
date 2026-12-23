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
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import axe from "axe-core";
import { JSDOM, VirtualConsole } from "jsdom";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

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

  const structural = [
    {
      id: "robots-noindex",
      ok:
        document.querySelector('meta[name="robots"]')?.getAttribute("content") ===
        "noindex, nofollow",
      detail: "meta robots phải là noindex, nofollow",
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
      ok: document.title.startsWith(page.titlePrefix),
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
