#!/usr/bin/env node
/**
 * Xuất bộ nhận diện thương hiệu (P1-04) từ font đã build + sharp.
 *
 * Cách chạy: pnpm build (để next/font tải woff2 vào .next/static/media) → pnpm brand:export.
 * Script ghi đè SVG gốc trong public/brand/ và xuất PNG tương ứng. Đây là script
 * build-time, không nằm trong bundle client.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as fontkit from "fontkit";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const brandDir = path.join(root, "public", "brand");
const nextStaticDir = path.join(root, ".next", "static");

const COLORS = {
  paper: "#F7F2E7",
  ink: "#1F2A22",
  inkMuted: "#536257",
  matcha900: "#243B2B",
  matcha700: "#36573F",
  matcha500: "#6F9461",
  matcha300: "#A9C293",
  matcha200: "#C9D9B7",
  matcha100: "#E4EDD7",
  hojicha600: "#8A5A3C",
  kinako200: "#EFE0C2",
  persimmon: "#B14A38",
};

function fail(message) {
  console.error(`brand:export — ${message}`);
  process.exit(1);
}

function walk(dir, extension) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    return statSync(full).isDirectory()
      ? walk(full, extension)
      : full.endsWith(extension)
        ? [full]
        : [];
  });
}

function loadFontFaces() {
  const cssFiles = walk(nextStaticDir, ".css");
  if (cssFiles.length === 0) fail("Không tìm thấy CSS build. Chạy `pnpm build` trước.");
  const css = cssFiles.map((file) => readFileSync(file, "utf8")).join("\n");
  const blocks = css.match(/@font-face\{[^}]+\}/g) ?? [];
  const faces = [];
  for (const block of blocks) {
    const cssFile = cssFiles[0];
    const family = /font-family:([^;]+)/.exec(block)?.[1]?.replace(/["']/g, "").trim();
    const weight = /font-weight:([^;]+)/.exec(block)?.[1]?.trim();
    const url = /src:url\(([^)]+)\)/.exec(block)?.[1];
    const range = /unicode-range:([^;]+)/.exec(block)?.[1] ?? "";
    if (!family || !url) continue;
    const file = path.resolve(path.dirname(cssFile), url);
    faces.push({ family, weight, range, file });
  }
  return faces;
}

const faces = loadFontFaces();

function fontFile(family, weight, { basicLatin = true } = {}) {
  const candidates = faces.filter(
    (face) =>
      face.family === family &&
      face.weight === weight &&
      (basicLatin ? face.range.includes("U+??") : !face.range.includes("U+??")),
  );
  if (candidates.length === 0) fail(`Không tìm thấy font ${family} ${weight} trong CSS build.`);
  return candidates[0].file;
}

const fraunces = fontkit.openSync(fontFile("Fraunces", "100 900")).getVariation({ wght: 650 });
const beVietnam600 = fontkit.openSync(fontFile("Be Vietnam Pro", "600"));
const beVietnam700 = fontkit.openSync(fontFile("Be Vietnam Pro", "700"));
const newsreader400 = fontkit
  .openSync(fontFile("Newsreader", "200 800"))
  .getVariation({ wght: 400 });
const newsreader400Viet = fontkit
  .openSync(fontFile("Newsreader", "200 800", { basicLatin: false }))
  .getVariation({ wght: 400 });

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function glyphToPath(glyph, { x, y, scale }) {
  const segments = [];
  for (const command of glyph.path.commands) {
    const letter = {
      moveTo: "M",
      lineTo: "L",
      quadraticCurveTo: "Q",
      bezierCurveTo: "C",
      closePath: "Z",
    }[command.command];
    if (!letter) fail(`Lệnh path không hỗ trợ: ${command.command}`);
    if (letter === "Z") {
      segments.push("Z");
      continue;
    }
    const coords = [];
    for (let index = 0; index < command.args.length; index += 2) {
      coords.push(
        round(x + command.args[index] * scale),
        round(y - command.args[index + 1] * scale),
      );
    }
    segments.push(`${letter}${coords.join(" ")}`);
  }
  return segments.join("");
}

function emptyBounds() {
  return { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
}

function extend(bounds, { minX, minY, maxX, maxY }) {
  bounds.minX = Math.min(bounds.minX, minX);
  bounds.minY = Math.min(bounds.minY, minY);
  bounds.maxX = Math.max(bounds.maxX, maxX);
  bounds.maxY = Math.max(bounds.maxY, maxY);
}

function layoutText(font, text, fontSize, { x = 0, baselineY = 0, letterSpacing = 0 } = {}) {
  const run = font.layout(text);
  const scale = fontSize / font.unitsPerEm;
  const bounds = emptyBounds();
  let penX = x;
  let d = "";
  for (let index = 0; index < run.glyphs.length; index += 1) {
    const glyph = run.glyphs[index];
    const position = run.positions[index];
    const glyphX = penX + (position.xOffset ?? 0) * scale;
    const glyphY = baselineY - (position.yOffset ?? 0) * scale;
    d += glyphToPath(glyph, { x: glyphX, y: glyphY, scale });
    const box = glyph.path.bbox;
    if (box.maxX > box.minX) {
      extend(bounds, {
        minX: glyphX + box.minX * scale,
        minY: glyphY - box.maxY * scale,
        maxX: glyphX + box.maxX * scale,
        maxY: glyphY - box.minY * scale,
      });
    }
    penX += position.xAdvance * scale + letterSpacing;
  }
  return { d, bounds, width: penX - x - letterSpacing };
}

/** Xếp chữ có fallback từng ký tự giữa subset latin và vietnamese. */
function layoutTextWithFallback(
  fonts,
  text,
  fontSize,
  { x = 0, baselineY = 0, letterSpacing = 0 } = {},
) {
  const bounds = emptyBounds();
  let penX = x;
  let d = "";
  for (const char of [...text]) {
    if (char === " ") {
      const spaceFont = fonts[0];
      penX +=
        (spaceFont.layout(" ").positions[0]?.xAdvance ?? spaceFont.unitsPerEm * 0.25) *
          (fontSize / spaceFont.unitsPerEm) +
        letterSpacing;
      continue;
    }
    const codePoint = char.codePointAt(0);
    const font = fonts.find((candidate) => candidate.hasGlyphForCodePoint(codePoint)) ?? fonts[0];
    const run = font.layout(char);
    const glyph = run.glyphs[0];
    const position = run.positions[0];
    const scale = fontSize / font.unitsPerEm;
    const glyphX = penX + (position.xOffset ?? 0) * scale;
    const glyphY = baselineY - (position.yOffset ?? 0) * scale;
    d += glyphToPath(glyph, { x: glyphX, y: glyphY, scale });
    const box = glyph.path.bbox;
    if (box.maxX > box.minX) {
      extend(bounds, {
        minX: glyphX + box.minX * scale,
        minY: glyphY - box.maxY * scale,
        maxX: glyphX + box.maxX * scale,
        maxY: glyphY - box.minY * scale,
      });
    }
    penX += position.xAdvance * scale + letterSpacing;
  }
  return { d, bounds, width: penX - x - letterSpacing };
}

function centeredTextPath(font, text, fontSize, cx, cy) {
  const probe = layoutText(font, text, fontSize, { x: 0, baselineY: 0 });
  const dx = cx - (probe.bounds.minX + probe.bounds.maxX) / 2;
  const dy = cy - (probe.bounds.minY + probe.bounds.maxY) / 2;
  return layoutText(font, text, fontSize, { x: dx, baselineY: dy }).d;
}

const AT_GLYPH_IN_SEAL = centeredTextPath(beVietnam700, "@", 36, 32, 35);

function atSeal({ cx, cy, size, ring, at, leaf }) {
  const scale = size / 64;
  const translateX = cx - 32 * scale;
  const translateY = cy - 29.5 * scale;
  return `<g transform="translate(${round(translateX)} ${round(translateY)}) scale(${round(scale, 4)})">
    <circle cx="32" cy="35" r="22" fill="none" stroke="${ring}" stroke-width="4.5"/>
    <path d="${AT_GLYPH_IN_SEAL}" fill="${at}"/>
    <g fill="${leaf}">
      <path d="M32 12C28 4.5 22 2 15.5 3.2 17.5 9 23.5 13 32 12Z"/>
      <path d="M32 12C34 5 40 2.5 47 4.2 45 9.5 39 13 32 12Z"/>
    </g>
  </g>`;
}

const THEMES = {
  light: {
    main: COLORS.ink,
    news: COLORS.matcha700,
    sealRing: COLORS.persimmon,
    at: COLORS.persimmon,
    leaf: COLORS.matcha700,
    rule: COLORS.matcha700,
  },
  dark: {
    main: COLORS.paper,
    news: COLORS.paper,
    sealRing: COLORS.paper,
    at: COLORS.paper,
    leaf: COLORS.paper,
    rule: COLORS.paper,
  },
};

function svgDocument({ width, height, viewBox, title, children }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}" role="img" aria-label="${title}">
  <title>${title}</title>
${children}
</svg>
`;
}

function buildHorizontalWordmark(tone) {
  const colors = THEMES[tone];
  const matchaSize = 92;
  const newsSize = 40;
  const sealSize = 66;
  const gapBeforeSeal = 18;
  const gapAfterSeal = 16;

  const matcha = layoutText(fraunces, "Matcha", matchaSize, { x: 0, baselineY: 0 });
  const sealCenterX = matcha.width + gapBeforeSeal + sealSize / 2;
  const sealCenterY = -matchaSize * 0.36;
  const newsStartX = sealCenterX + sealSize / 2 + gapAfterSeal;
  const newsLetterSpacing = newsSize * 0.18;
  const news = layoutText(beVietnam600, "News", newsSize, {
    x: newsStartX,
    baselineY: 0,
    letterSpacing: newsLetterSpacing,
  });

  const sealScale = sealSize / 64;
  const sealBounds = {
    minX: sealCenterX - 32 * sealScale,
    maxX: sealCenterX + 32 * sealScale,
    minY: sealCenterY - 27.5 * sealScale,
    maxY: sealCenterY + 27.5 * sealScale,
  };

  const bounds = emptyBounds();
  extend(bounds, matcha.bounds);
  extend(bounds, news.bounds);
  extend(bounds, sealBounds);
  const padding = 14;
  const width = Math.ceil(bounds.maxX - bounds.minX + padding * 2);
  const height = Math.ceil(bounds.maxY - bounds.minY + padding * 2);
  const offsetX = padding - bounds.minX;
  const offsetY = padding - bounds.minY;

  const body = `<g transform="translate(${round(offsetX)} ${round(offsetY)})">
    <path d="${matcha.d}" fill="${colors.main}"/>
    ${atSeal({
      cx: sealCenterX,
      cy: sealCenterY,
      size: sealSize,
      ring: colors.sealRing,
      at: colors.at,
      leaf: colors.leaf,
    })}
    <path d="${news.d}" fill="${colors.news}"/>
  </g>`;

  return {
    svg: svgDocument({
      width,
      height,
      viewBox: `0 0 ${width} ${height}`,
      title: "Matcha @ News",
      children: body,
    }),
    width,
    height,
  };
}

function buildVerticalWordmark(tone) {
  const colors = THEMES[tone];
  const matchaSize = 68;
  const sealSize = 58;
  const newsSize = 26;
  const matcha = layoutText(fraunces, "Matcha", matchaSize, { x: 0, baselineY: 0 });
  const news = layoutText(beVietnam600, "News", newsSize, {
    x: 0,
    baselineY: 0,
    letterSpacing: newsSize * 0.22,
  });
  const ruleWidth = Math.max(168, Math.ceil(matcha.width));
  const sealVisualHeight = (55 / 64) * sealSize;
  const matchaHeight = matcha.bounds.maxY - matcha.bounds.minY;
  const newsHeight = news.bounds.maxY - news.bounds.minY;
  const topRuleY = 0;
  const matchaTop = topRuleY + 18;
  const matchaBaseline = matchaTop - matcha.bounds.minY;
  const sealTop = matchaTop + matchaHeight + 14;
  const sealCenterY = sealTop + sealVisualHeight / 2;
  const newsTop = sealTop + sealVisualHeight + 12;
  const newsBaseline = newsTop - news.bounds.minY;
  const bottomRuleY = newsTop + newsHeight + 16;

  const padding = 16;
  const contentWidth = ruleWidth;
  const contentHeight = bottomRuleY;
  const width = Math.ceil(contentWidth + padding * 2);
  const height = Math.ceil(contentHeight + padding * 2);
  const centerX = width / 2;
  const offsetX = centerX - matcha.width / 2;
  const offsetNewsX = centerX - news.width / 2;

  const body = `<g transform="translate(0 ${padding})">
    <path d="M${round(centerX - ruleWidth / 2)} ${topRuleY}H${round(centerX + ruleWidth / 2)}" stroke="${colors.rule}" stroke-width="1.5" stroke-linecap="round" opacity="0.55"/>
    <path d="${matcha.d}" transform="translate(${round(offsetX)} ${round(matchaBaseline)})" fill="${colors.main}"/>
    ${atSeal({
      cx: centerX,
      cy: sealCenterY,
      size: sealSize,
      ring: colors.sealRing,
      at: colors.at,
      leaf: colors.leaf,
    })}
    <path d="${news.d}" transform="translate(${round(offsetNewsX)} ${round(newsBaseline)})" fill="${colors.news}"/>
    <path d="M${round(centerX - ruleWidth / 2)} ${round(bottomRuleY)}H${round(centerX + ruleWidth / 2)}" stroke="${colors.rule}" stroke-width="1.5" stroke-linecap="round" opacity="0.55"/>
  </g>`;

  return {
    svg: svgDocument({
      width,
      height,
      viewBox: `0 0 ${width} ${height}`,
      title: "Matcha @ News",
      children: body,
    }),
    width,
    height,
  };
}

function buildMark() {
  const size = 512;
  return svgDocument({
    width: size,
    height: size,
    viewBox: `0 0 ${size} ${size}`,
    title: "Biểu tượng Matcha @ News",
    children: `<rect width="${size}" height="${size}" rx="112" fill="${COLORS.matcha700}"/>
  ${atSeal({
    cx: 256,
    cy: 258,
    size: 460,
    ring: COLORS.paper,
    at: COLORS.paper,
    leaf: COLORS.matcha200,
  })}`,
  });
}

function buildMatchiFace() {
  const apronAtGlyph = centeredTextPath(beVietnam700, "@", 48, 256, 404);
  return `<g>
    <!-- Mầm trà non -->
    <path d="M256 150C256 122 258 100 264 80" fill="none" stroke="${COLORS.matcha200}" stroke-width="14" stroke-linecap="round"/>
    <path d="M263 100C240 70 206 62 176 70 188 98 218 116 263 112Z" fill="${COLORS.matcha200}" stroke="${COLORS.ink}" stroke-width="8" stroke-linejoin="round"/>
    <path d="M264 96C288 66 322 58 352 66 340 94 310 112 264 108Z" fill="${COLORS.matcha200}" stroke="${COLORS.ink}" stroke-width="8" stroke-linejoin="round"/>
    <!-- Thân mochi matcha -->
    <path d="M256 142C354 142 414 214 414 306 414 392 352 448 256 448 160 448 98 392 98 306 98 214 158 142 256 142Z" fill="${COLORS.matcha300}" stroke="${COLORS.ink}" stroke-width="10" stroke-linejoin="round"/>
    <path d="M150 246C176 196 222 174 274 180 236 202 198 236 176 288 160 282 148 266 150 246Z" fill="${COLORS.matcha200}"/>
    <path d="M332 428C372 402 394 356 394 302 380 344 350 388 302 418 292 424 302 436 332 428Z" fill="${COLORS.matcha500}"/>
    <!-- Mắt hạt đậu -->
    <ellipse cx="198" cy="294" rx="20" ry="26" fill="${COLORS.ink}"/>
    <ellipse cx="314" cy="294" rx="20" ry="26" fill="${COLORS.ink}"/>
    <circle cx="191" cy="284" r="6.5" fill="${COLORS.paper}"/>
    <circle cx="307" cy="284" r="6.5" fill="${COLORS.paper}"/>
    <!-- Má hồng kem -->
    <ellipse cx="154" cy="346" rx="26" ry="13" fill="${COLORS.kinako200}"/>
    <ellipse cx="358" cy="346" rx="26" ry="13" fill="${COLORS.kinako200}"/>
    <!-- Miệng cười -->
    <path d="M236 340C246 354 266 354 276 340" fill="none" stroke="${COLORS.ink}" stroke-width="8" stroke-linecap="round"/>
    <!-- Tạp dề giấy + dấu @ -->
    <path d="M188 392C220 406 292 406 324 392L340 438C300 456 212 456 172 438Z" fill="${COLORS.paper}" stroke="${COLORS.ink}" stroke-width="8" stroke-linejoin="round"/>
    <path d="${apronAtGlyph}" fill="${COLORS.persimmon}"/>
  </g>`;
}

function buildAppIcon({ rounded }) {
  const size = 512;
  const background = rounded
    ? `<rect width="${size}" height="${size}" rx="112" fill="${COLORS.matcha700}"/>`
    : `<rect width="${size}" height="${size}" fill="${COLORS.matcha700}"/>`;
  return svgDocument({
    width: size,
    height: size,
    viewBox: `0 0 ${size} ${size}`,
    title: "Biểu tượng ứng dụng Matcha @ News — mặt Matchi",
    children: `${background}
  ${buildMatchiFace()}`,
  });
}

function buildSocialAvatar() {
  const size = 512;
  return svgDocument({
    width: size,
    height: size,
    viewBox: `0 0 ${size} ${size}`,
    title: "Ảnh đại diện Matcha @ News",
    children: `<rect width="${size}" height="${size}" fill="${COLORS.matcha700}"/>
  ${atSeal({
    cx: 256,
    cy: 262,
    size: 408,
    ring: COLORS.paper,
    at: COLORS.paper,
    leaf: COLORS.matcha200,
  })}`,
  });
}

function buildOgLogo() {
  const width = 1200;
  const height = 630;
  const colors = THEMES.light;
  const matchaSize = 92;
  const newsSize = 40;
  const sealSize = 66;
  const matcha = layoutText(fraunces, "Matcha", matchaSize, { x: 0, baselineY: 0 });
  const sealGap = 18;
  const sealCenterX = matcha.width + sealGap + sealSize / 2;
  const sealCenterY = -matchaSize * 0.36;
  const newsStartX = sealCenterX + sealSize / 2 + 16;
  const news = layoutText(beVietnam600, "News", newsSize, {
    x: newsStartX,
    baselineY: 0,
    letterSpacing: newsSize * 0.18,
  });
  const bounds = emptyBounds();
  extend(bounds, matcha.bounds);
  extend(bounds, news.bounds);
  const sealScale = sealSize / 64;
  extend(bounds, {
    minX: sealCenterX - 32 * sealScale,
    maxX: sealCenterX + 32 * sealScale,
    minY: sealCenterY - 27.5 * sealScale,
    maxY: sealCenterY + 27.5 * sealScale,
  });
  const wordmarkWidth = bounds.maxX - bounds.minX;
  const scale = Math.min(1.52, 900 / wordmarkWidth);
  const wordmarkCenterX = width / 2;
  const wordmarkCenterY = 286;
  const translateX = wordmarkCenterX - ((bounds.minX + bounds.maxX) / 2) * scale;
  const translateY = wordmarkCenterY - ((bounds.minY + bounds.maxY) / 2) * scale;

  const tagline = layoutTextWithFallback(
    [newsreader400, newsreader400Viet],
    "Tin tức ủ chậm. Góc nhìn chín kỹ.",
    32,
    { x: 0, baselineY: 0, letterSpacing: 0.4 },
  );
  const taglineX = width / 2 - tagline.width / 2;
  const taglineBaseline = 470;

  const body = `<rect width="${width}" height="${height}" fill="${COLORS.paper}"/>
  <rect x="34" y="34" width="${width - 68}" height="${height - 68}" rx="10" fill="none" stroke="${COLORS.matcha700}" stroke-width="2"/>
  <rect x="46" y="46" width="${width - 92}" height="${height - 92}" rx="6" fill="none" stroke="${COLORS.persimmon}" stroke-width="1.25" opacity="0.65"/>
  <g transform="translate(${round(translateX)} ${round(translateY)}) scale(${round(scale, 4)})">
    <path d="${matcha.d}" fill="${colors.main}"/>
    ${atSeal({
      cx: sealCenterX,
      cy: sealCenterY,
      size: sealSize,
      ring: colors.sealRing,
      at: colors.at,
      leaf: colors.leaf,
    })}
    <path d="${news.d}" fill="${colors.news}"/>
  </g>
  <path d="M${width / 2 - 64} 424H${width / 2 + 64}" stroke="${COLORS.persimmon}" stroke-width="2" stroke-linecap="round"/>
  <path d="${tagline.d}" transform="translate(${round(taglineX)} ${taglineBaseline})" fill="${COLORS.inkMuted}"/>`;

  return svgDocument({
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    title: "Matcha @ News — Tin tức ủ chậm. Góc nhìn chín kỹ.",
    children: body,
  });
}

function writeSvg(name, svg) {
  writeFileSync(path.join(brandDir, name), svg, "utf8");
}

async function exportPng(svgName, pngName, options = {}) {
  const svg = readFileSync(path.join(brandDir, svgName));
  let pipeline = sharp(svg, { density: options.density ?? 384 });
  if (options.width && options.height) {
    pipeline = pipeline.resize(options.width, options.height, { fit: "contain" });
  } else if (options.height) {
    pipeline = pipeline.resize({ height: options.height });
  } else if (options.width) {
    pipeline = pipeline.resize({ width: options.width });
  }
  await pipeline.png({ compressionLevel: 9 }).toFile(path.join(brandDir, pngName));
  const size = statSync(path.join(brandDir, pngName)).size;
  console.log(`  PNG ${pngName} (${size} bytes)`);
}

async function main() {
  mkdirSync(brandDir, { recursive: true });
  console.log("brand:export — ghi SVG gốc…");
  writeSvg("mark.svg", buildMark());
  writeSvg("app-icon.svg", buildAppIcon({ rounded: true }));
  writeSvg("app-icon-square.svg", buildAppIcon({ rounded: false }));
  writeSvg("social-avatar.svg", buildSocialAvatar());
  writeSvg("og-logo.svg", buildOgLogo());
  for (const tone of ["light", "dark"]) {
    writeSvg(`wordmark-horizontal-${tone}.svg`, buildHorizontalWordmark(tone).svg);
    writeSvg(`wordmark-vertical-${tone}.svg`, buildVerticalWordmark(tone).svg);
  }

  console.log("brand:export — xuất PNG…");
  await exportPng("mark.svg", "favicon-16.png", { width: 16, height: 16 });
  await exportPng("mark.svg", "favicon-32.png", { width: 32, height: 32 });
  await exportPng("app-icon-square.svg", "apple-touch-icon.png", { width: 180, height: 180 });
  await exportPng("app-icon.svg", "app-icon-192.png", { width: 192, height: 192 });
  await exportPng("app-icon.svg", "app-icon-512.png", { width: 512, height: 512 });
  await exportPng("app-icon-square.svg", "app-icon-maskable-512.png", { width: 512, height: 512 });
  await exportPng("social-avatar.svg", "social-avatar-512.png", { width: 512, height: 512 });
  await exportPng("og-logo.svg", "og-logo-1200x630.png", { width: 1200, height: 630 });
  await exportPng("wordmark-horizontal-light.svg", "wordmark-horizontal-light.png", {
    height: 220,
  });
  await exportPng("wordmark-horizontal-dark.svg", "wordmark-horizontal-dark.png", { height: 220 });
  await exportPng("wordmark-vertical-light.svg", "wordmark-vertical-light.png", { height: 360 });
  await exportPng("wordmark-vertical-dark.svg", "wordmark-vertical-dark.png", { height: 360 });
  console.log("brand:export — xong.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
