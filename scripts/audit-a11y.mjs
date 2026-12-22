#!/usr/bin/env node
/**
 * Kiểm tra tiếp cận tự động cho /lab trên HTML đã build (P1-09).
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
const labHtmlPath = path.join(root, ".next", "server", "app", "lab.html");

if (!existsSync(labHtmlPath)) {
  console.error("Không tìm thấy .next/server/app/lab.html — chạy `pnpm build` trước rồi thử lại.");
  process.exit(1);
}

const html = readFileSync(labHtmlPath, "utf8");
const virtualConsole = new VirtualConsole();
const dom = new JSDOM(html, {
  runScripts: "outside-only",
  pretendToBeVisual: true,
  url: "http://localhost/lab",
  virtualConsole,
});
const { window } = dom;
const { document } = window;

// jsdom không có layout: axe gọi elementFromPoint để phát hiện dialog đang mở.
// Trả null là trạng thái "không có lớp phủ" an toàn cho HTML tĩnh của /lab.
document.elementFromPoint = () => null;

window.eval(axe.source);
const results = await window.axe.run(document, {
  resultTypes: ["violations", "passes", "incomplete"],
});

const blockingImpacts = new Set(["serious", "critical"]);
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
    id: "lab-title",
    ok: document.title.startsWith("Lab"),
    detail: "title phải bắt đầu bằng “Lab”",
  },
  {
    id: "lang-vi",
    ok: document.documentElement.lang === "vi",
    detail: "html lang phải là vi",
  },
];

const incomplete = results.incomplete.map((item) => `${item.id}:${item.nodes.length}`);
console.log(
  `/lab a11y — axe pass ${results.passes.length}, violations ${results.violations.length} ` +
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
  console.error(
    "A11y audit thất bại: sửa các mục ✗ ở trên rồi chạy lại `pnpm build && pnpm audit:a11y`.",
  );
  process.exit(1);
}

console.log("A11y audit đạt: 0 lỗi serious/critical, cấu trúc trang hợp lệ.");
