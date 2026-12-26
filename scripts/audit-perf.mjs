#!/usr/bin/env node
/**
 * Kiểm tra ngân sách hiệu năng trên HTML đã build (P2-12, docs/03-ARCHITECTURE.md §13).
 * Chạy: pnpm build && pnpm audit:perf
 *
 * Đo trực tiếp từ các file HTML trong .next/server/app:
 * - JS first-load hiện đại (bỏ chunk `noModule` polyfill) — gzip + brotli
 * - CSS, font preload (woff2), ảnh hero (preload fetchPriority=high), request bên thứ ba
 *
 * Ngân sách cứng (fail CI): CSS ≤ 50KB gzip, font above-the-fold ≤ 150KB,
 * ảnh hero ≤ 250KB, third-party ≤ 2. JS bài viết ≤ 120KB gzip / trang chủ ≤ 160KB
 * đang vượt sàn framework Next 16.5 + React 19 (~133KB gzip trước code ứng dụng),
 * nên mặc định chỉ cảnh báo; thêm `--strict-js` để biến cảnh báo thành lỗi.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const strictJs = process.argv.includes("--strict-js");
const verbose = process.argv.includes("--verbose");

export const PERF_BUDGETS = {
  articleJsGzipKb: 120,
  homeJsGzipKb: 160,
  cssGzipKb: 50,
  fontPreloadKb: 150,
  heroImageKb: 250,
  thirdPartyRequests: 2,
};

const toKb = (bytes) => bytes / 1024;
const fmt = (bytes) => `${toKb(bytes).toFixed(1)}KB`;

function gzipSize(buffer) {
  return zlib.gzipSync(buffer, { level: 9 }).length;
}

function brotliSize(buffer) {
  return zlib.brotliCompressSync(buffer).length;
}

function parseAttributes(raw) {
  const attrs = {};
  const re = /([a-zA-Z0-9:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = re.exec(raw))) {
    const name = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[name] = value;
  }
  return attrs;
}

function publicFileForUrl(url) {
  const clean = url.split(/[?#]/)[0];
  if (/^https?:\/\//i.test(clean) || clean.startsWith("//")) return null;
  if (!clean.startsWith("/")) return null;
  if (clean.startsWith("/_next/")) {
    return path.join(root, ".next", clean.replace(/^\/_next\//, ""));
  }
  return path.join(root, "public", clean.replace(/^\//, ""));
}

function readBytesIfLocal(url) {
  const file = publicFileForUrl(url);
  if (!file) return null;
  if (!existsSync(file)) return { file, bytes: null };
  return { file, bytes: readFileSync(file) };
}

function collectAssets(html) {
  const scripts = new Map();
  const stylesheets = new Set();
  const fonts = new Set();
  const imagePreloads = [];
  const external = new Set();

  for (const match of html.matchAll(/<script\b([^>]*)>/g)) {
    const attrs = parseAttributes(match[1]);
    const src = attrs.src;
    if (!src) continue;
    if ("nomodule" in attrs) continue;
    scripts.set(src, attrs);
    if (/^(https?:)?\/\//i.test(src)) external.add(src);
  }

  for (const match of html.matchAll(/<link\b([^>]*)>/g)) {
    const attrs = parseAttributes(match[1]);
    const rel = (attrs.rel ?? "").toLowerCase();
    const href = attrs.href;
    if (!href) continue;
    if (rel.split(/\s+/).includes("stylesheet") || (rel === "preload" && attrs.as === "style")) {
      stylesheets.add(href);
      if (/^(https?:)?\/\//i.test(href)) external.add(href);
    } else if (rel === "preload" && attrs.as === "font") {
      fonts.add(href);
      if (/^(https?:)?\/\//i.test(href)) external.add(href);
    } else if (rel === "preload" && attrs.as === "image") {
      imagePreloads.push(attrs);
      if (/^(https?:)?\/\//i.test(href)) external.add(href);
    }
  }

  for (const match of html.matchAll(/<img\b([^>]*)>/g)) {
    const attrs = parseAttributes(match[1]);
    if (attrs.fetchpriority?.toLowerCase() === "high" && attrs.src) {
      imagePreloads.push(attrs);
    }
  }

  const heroCandidates = [];
  for (const attrs of imagePreloads) {
    const href = attrs.href ?? attrs.src;
    if (!href) continue;
    if (attrs.fetchpriority?.toLowerCase() === "high") heroCandidates.push(href);
    else if (/\/illustrations\/covers\//.test(href)) heroCandidates.push(href);
  }

  return {
    scripts: [...scripts.keys()],
    stylesheets: [...stylesheets],
    fonts: [...fonts],
    heroCandidates: [...new Set(heroCandidates)],
    external: [...external],
  };
}

function measurePage(label, kind, htmlPath) {
  const relPath = path.relative(root, htmlPath).replace(/\\/g, "/");
  const html = readFileSync(htmlPath, "utf8");
  const assets = collectAssets(html);

  let jsRaw = 0;
  let jsGzip = 0;
  let jsBrotli = 0;
  const jsFiles = [];
  for (const url of assets.scripts) {
    const file = publicFileForUrl(url);
    if (!file || !existsSync(file)) {
      throw new Error(`Thiếu file JS đã build cho ${url} (${relPath})`);
    }
    const buffer = readFileSync(file);
    jsRaw += buffer.length;
    jsGzip += gzipSize(buffer);
    jsBrotli += brotliSize(buffer);
    jsFiles.push({ url, bytes: buffer.length, gzip: gzipSize(buffer) });
  }

  let cssRaw = 0;
  let cssGzip = 0;
  for (const url of assets.stylesheets) {
    const file = publicFileForUrl(url);
    if (!file || !existsSync(file)) {
      throw new Error(`Thiếu file CSS đã build cho ${url} (${relPath})`);
    }
    const buffer = readFileSync(file);
    cssRaw += buffer.length;
    cssGzip += gzipSize(buffer);
  }

  let fontBytes = 0;
  for (const url of assets.fonts) {
    const file = publicFileForUrl(url);
    if (!file || !existsSync(file)) {
      throw new Error(`Thiếu file font preload ${url} (${relPath})`);
    }
    fontBytes += readFileSync(file).length;
  }

  let heroBytes = 0;
  let heroRef = null;
  for (const url of assets.heroCandidates) {
    const info = readBytesIfLocal(url);
    if (!info?.bytes) continue;
    if (info.bytes.length > heroBytes) {
      heroBytes = info.bytes.length;
      heroRef = url;
    }
  }

  return {
    label,
    kind,
    htmlPath: relPath,
    scripts: jsFiles,
    jsRaw,
    jsGzip,
    jsBrotli,
    jsCount: assets.scripts.length,
    cssRaw,
    cssGzip,
    fontCount: assets.fonts.length,
    fontBytes,
    heroBytes,
    heroRef,
    external: assets.external,
    htmlBytes: Buffer.byteLength(html),
  };
}

function findFirstHtml(dir, preferred) {
  const full = path.join(root, ".next", "server", "app", dir);
  if (!existsSync(full)) return null;
  if (preferred) {
    const candidate = path.join(full, preferred);
    if (existsSync(candidate)) return candidate;
  }
  const entries = readdirSync(full)
    .filter((name) => name.endsWith(".html"))
    .sort();
  return entries.length > 0 ? path.join(full, entries[0]) : null;
}

function selectPages() {
  const pages = [];
  const add = (label, kind, htmlPath) => {
    if (htmlPath && existsSync(htmlPath)) pages.push({ label, kind, htmlPath });
    else pages.push({ label, kind, htmlPath: null });
  };
  add("Trang chủ /", "home", path.join(root, ".next", "server", "app", "index.html"));
  add(
    "Bài viết",
    "article",
    findFirstHtml(path.join("bai-viet"), "doc-tin-cham-truoc-khi-chia-se.html"),
  );
  add("Xu hướng", "page", path.join(root, ".next", "server", "app", "xu-huong.html"));
  add("Chuyên mục", "page", findFirstHtml(path.join("chu-de"), "cong-nghe.html"));
  add("Tác giả", "page", findFirstHtml("tac-gia"));
  add("Tag", "page", findFirstHtml("tag"));
  for (const slug of ["gioi-thieu", "nguyen-tac-bien-tap", "lien-he", "ban-tin"]) {
    add(slug, "page", path.join(root, ".next", "server", "app", `${slug}.html`));
  }
  add("404", "page", path.join(root, ".next", "server", "app", "_not-found.html"));
  return pages;
}

const pages = selectPages();
if (!pages.some((page) => page.htmlPath)) {
  console.error("Không tìm thấy HTML đã build trong .next/server/app — chạy `pnpm build` trước.");
  process.exit(1);
}

const reports = [];
let failed = false;
const failures = [];
let jsWarning = false;

console.log("Ngân sách hiệu năng P2-12 (đo trên HTML build, JS bỏ chunk noModule):");

for (const page of pages) {
  if (!page.htmlPath) {
    console.log(`- ${page.label}: bỏ qua (không có HTML trong build này — ví dụ staging không có DB)`);
    continue;
  }
  const report = measurePage(page.label, page.kind, page.htmlPath);
  reports.push(report);
  console.log(
    `- ${report.label}: JS ${fmt(report.jsGzip)} gz / ${fmt(report.jsBrotli)} br (${report.jsCount} file) | ` +
      `CSS ${fmt(report.cssGzip)} gz | font preload ${report.fontCount} file ${fmt(report.fontBytes)} | ` +
      `hero ${report.heroBytes > 0 ? fmt(report.heroBytes) + ` (${report.heroRef})` : "—"} | ` +
      `third-party ${report.external.length}`,
  );
  if (verbose) {
    for (const script of report.scripts) {
      console.log(`    ${fmt(script.gzip)} gz ${script.url}`);
    }
  }
}

const maxCss = Math.max(...reports.map((item) => item.cssGzip));
const maxFont = Math.max(...reports.map((item) => item.fontBytes));
const maxHero = Math.max(...reports.map((item) => item.heroBytes));
const maxThirdParty = Math.max(...reports.map((item) => item.external.length));

function check(id, ok, detail) {
  if (ok) {
    console.log(`PASS ${id}`);
  } else {
    failed = true;
    failures.push(id);
    console.error(`FAIL ${id}: ${detail}`);
  }
}

check(
  "css-gzip",
  toKb(maxCss) <= PERF_BUDGETS.cssGzipKb,
  `CSS ${fmt(maxCss)} gz vượt ngân sách ${PERF_BUDGETS.cssGzipKb}KB gzip`,
);
check(
  "font-preload",
  toKb(maxFont) <= PERF_BUDGETS.fontPreloadKb,
  `font preload ${fmt(maxFont)} vượt ngân sách ${PERF_BUDGETS.fontPreloadKb}KB woff2`,
);
check(
  "hero-image",
  toKb(maxHero) <= PERF_BUDGETS.heroImageKb,
  `ảnh hero ${fmt(maxHero)} vượt ngân sách ${PERF_BUDGETS.heroImageKb}KB`,
);
check(
  "third-party",
  maxThirdParty <= PERF_BUDGETS.thirdPartyRequests,
  `${maxThirdParty} request bên thứ ba vượt ngân sách ${PERF_BUDGETS.thirdPartyRequests}`,
);

function jsBudget(id, kind, budgetKb, label) {
  const relevant = reports.filter((item) => item.kind === kind);
  if (relevant.length === 0) {
    console.log(`SKIP ${id}: không có HTML ${label} trong build này`);
    return;
  }
  for (const report of relevant) {
    const gzKb = toKb(report.jsGzip);
    if (gzKb <= budgetKb) {
      console.log(`PASS ${id}: ${label} ${gzKb.toFixed(1)}KB gzip ≤ ${budgetKb}KB`);
    } else {
      jsWarning = true;
      const message =
        `${label} JS ${gzKb.toFixed(1)}KB gzip (${toKb(report.jsBrotli).toFixed(1)}KB brotli) ` +
        `vượt ngân sách ${budgetKb}KB gzip — sàn framework Next 16.5 + React 19 chiếm ~133KB gzip ` +
        `trước code ứng dụng (xem docs/03-ARCHITECTURE.md §13)`;
      if (strictJs) {
        failed = true;
        failures.push(id);
        console.error(`FAIL ${id}: ${message}`);
      } else {
        console.warn(`WARN ${id}: ${message}`);
      }
    }
  }
}

jsBudget("js-article-gzip", "article", PERF_BUDGETS.articleJsGzipKb, "trang bài");
jsBudget("js-home-gzip", "home", PERF_BUDGETS.homeJsGzipKb, "trang chủ");

if (failed) {
  console.error(
    `Audit hiệu năng thất bại (${failures.join(", ")}). Sửa ngân sách vượt rồi chạy lại \`pnpm build && pnpm audit:perf\`.`,
  );
  process.exit(1);
}

if (jsWarning) {
  console.warn(
    "Audit hiệu năng: các ngân sách CSS/font/ảnh/third-party đạt; ngân sách JS total đang vượt do sàn framework (cảnh báo, chưa chặn CI). Dùng `--strict-js` để chặn.",
  );
} else {
  console.log("Audit hiệu năng đạt toàn bộ ngân sách đo được.");
}
