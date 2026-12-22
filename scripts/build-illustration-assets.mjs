#!/usr/bin/env node
/**
 * Sinh bộ minh hoạ 5 trụ cột (P1-08) vào public/illustrations/:
 *   covers/cover-{id}.svg       — 5 mẫu ảnh bìa 1600×900 (paper-cut, không chữ tiêu đề)
 *   covers/cover-{id}-og.png    — bản 1200×630 cho OG tĩnh / fallback ảnh bìa
 *   spots/spot-{slug}.svg       — 5 spot minh hoạ 320×320
 *   patterns/pattern-{slug}.svg — 5 hoạ tiết tile 160×160
 *
 * Chạy: pnpm illustrations:build
 * Chỉ dùng `sharp` devDependency sẵn có + hình học phẳng; màu chỉ từ primitive
 * trong src/styles/tokens.css; không raster nhúng, không <text>, không URL ngoài.
 * Toàn bộ nét vẽ là tác phẩm gốc của Matcha @ News (không dùng asset bên thứ ba).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public", "illustrations");
const coverDir = path.join(outDir, "covers");
const spotDir = path.join(outDir, "spots");
const patternDir = path.join(outDir, "patterns");

const C = {
  ink: "#1f2a22",
  inkMuted: "#536257",
  paper: "#f7f2e7",
  paperRaised: "#fcf8ef",
  paperSunk: "#eee7d7",
  matcha100: "#e4edd7",
  matcha200: "#c9d9b7",
  matcha300: "#a9c293",
  matcha500: "#6f9461",
  matcha700: "#36573f",
  matcha900: "#243b2b",
  hojicha300: "#d8b48f",
  hojicha600: "#8a5a3c",
  kinako200: "#efe0c2",
  persimmon: "#b14a38",
};

const appIcon = readFileSync(path.join(root, "public", "brand", "app-icon.svg"), "utf8");
const AT_GLYPH = /<path d="([^"]+)" fill="#B14A38"\/>/.exec(appIcon)?.[1];
if (!AT_GLYPH) throw new Error("Không tìm thấy glyph @ trong public/brand/app-icon.svg");

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function svgDocument({ width, height, title, children }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}">
  <title>${title}</title>
${children}
</svg>
`;
}

function dotGrid({ x, y, cols, rows, gap, r, fill, opacity = 1 }) {
  const dots = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const cx = x + col * gap + (row % 2 ? gap / 2 : 0);
      const cy = y + row * gap;
      dots.push(`<circle cx="${cx}" cy="${cy}" r="${r}"/>`);
    }
  }
  return `<g fill="${fill}" opacity="${opacity}">${dots.join("")}</g>`;
}

/** Mép xé kiểu giấy cắt: cạnh trái răng cưa nhẹ (toạ độ tuyệt đối). */
function tornPanelPath(x, y, w, h) {
  const zig = [0, 16, 6, 24, 8, 18, 2, 26, 10, 20, 4, 22, 8, 14];
  const steps = zig.length;
  const stepH = h / steps;
  const points = [
    `M${x} ${y}`,
    `L${x + w} ${y}`,
    `L${x + w} ${y + h}`,
    `L${x + zig[steps - 1]} ${y + h}`,
  ];
  for (let index = steps - 1; index >= 0; index -= 1) {
    points.push(`L${x + zig[index]} ${(y + stepH * index).toFixed(1)}`);
  }
  return `${points.join(" ")} Z`;
}

function motif(fn, { x, y, scale = 1, rotate = 0 }) {
  return `<g transform="translate(${x} ${y}) rotate(${rotate} 150 150) scale(${scale})">${fn()}</g>`;
}

/* -------------------------------------------------------------------------- */
/* Motifs 5 trụ cột (hệ toạ độ 300×300)                                       */
/* -------------------------------------------------------------------------- */

function motifThoiCuoc() {
  return `
  <ellipse cx="150" cy="282" rx="112" ry="13" fill="${C.paperSunk}"/>
  <g transform="rotate(6 214 118)">
    <rect x="204" y="34" width="20" height="20" rx="5" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="7"/>
    <circle cx="214" cy="118" r="70" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="8"/>
    <circle cx="214" cy="118" r="54" fill="none" stroke="${C.matcha200}" stroke-width="6"/>
    <path d="M214 76V86M214 150V160M172 118H182M246 118H256" fill="none" stroke="${C.inkMuted}" stroke-width="6" stroke-linecap="round"/>
    <path d="M214 118V86" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>
    <path d="M214 118L242 134" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>
    <circle cx="214" cy="118" r="8" fill="${C.persimmon}" stroke="${C.ink}" stroke-width="4"/>
  </g>
  <g transform="rotate(-7 130 196)">
    <rect x="30" y="112" width="196" height="168" rx="7" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="8"/>
    <path d="M58 112V280" fill="none" stroke="${C.inkMuted}" stroke-width="4"/>
    <rect x="72" y="130" width="96" height="12" rx="4" fill="${C.matcha700}"/>
    <rect x="72" y="152" width="136" height="18" rx="3" fill="${C.inkMuted}"/>
    <rect x="72" y="178" width="64" height="56" rx="5" fill="${C.matcha200}" stroke="${C.ink}" stroke-width="5"/>
    <circle cx="102" cy="202" r="13" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="4"/>
    <path d="M72 234C86 214 98 226 110 212 120 202 130 222 136 234Z" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>
    <g fill="${C.inkMuted}" opacity="0.55">
      <rect x="148" y="180" width="58" height="8" rx="4"/><rect x="148" y="196" width="50" height="8" rx="4"/><rect x="148" y="212" width="56" height="8" rx="4"/><rect x="148" y="228" width="44" height="8" rx="4"/>
      <rect x="72" y="248" width="134" height="8" rx="4"/><rect x="72" y="264" width="96" height="8" rx="4"/>
    </g>
  </g>`;
}

function motifVanHoa() {
  return `
  <ellipse cx="150" cy="284" rx="112" ry="13" fill="${C.paperSunk}"/>
  <path d="M150 14V48" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>
  <rect x="128" y="46" width="44" height="14" rx="4" fill="${C.matcha700}" stroke="${C.ink}" stroke-width="6"/>
  <ellipse cx="150" cy="100" rx="46" ry="44" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="8"/>
  <path d="M108 100C124 88 176 88 192 100M110 118C128 128 172 128 190 118M118 76C132 68 168 68 182 76" fill="none" stroke="${C.hojicha600}" stroke-width="4" stroke-linecap="round"/>
  <rect x="132" y="140" width="36" height="12" rx="4" fill="${C.matcha700}" stroke="${C.ink}" stroke-width="6"/>
  <path d="M150 152V186" fill="none" stroke="${C.persimmon}" stroke-width="6" stroke-linecap="round"/>
  <path d="M150 166C140 174 136 184 138 194M150 166C160 174 164 184 162 194" fill="none" stroke="${C.persimmon}" stroke-width="5" stroke-linecap="round"/>
  <path d="M150 186C116 166 82 166 48 180V260C82 246 116 248 150 266Z" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round"/>
  <path d="M150 186C184 166 218 166 252 180V260C218 246 184 248 150 266Z" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round"/>
  <path d="M150 186V266" fill="none" stroke="${C.ink}" stroke-width="6"/>
  <g fill="${C.inkMuted}" opacity="0.5">
    <rect x="66" y="198" width="64" height="7" rx="3.5"/><rect x="66" y="214" width="56" height="7" rx="3.5"/><rect x="66" y="230" width="62" height="7" rx="3.5"/>
    <rect x="170" y="198" width="64" height="7" rx="3.5"/><rect x="176" y="214" width="52" height="7" rx="3.5"/><rect x="170" y="230" width="58" height="7" rx="3.5"/>
  </g>
  <path d="M48 136Q50 146 60 148 50 150 48 160 46 150 36 148 46 146 48 136Z" fill="${C.persimmon}"/>
  <path d="M252 126Q254 134 262 136 254 138 252 146 250 138 242 136 250 134 252 126Z" fill="${C.matcha500}"/>`;
}

function motifCongNghe() {
  return `
  <ellipse cx="150" cy="284" rx="112" ry="13" fill="${C.paperSunk}"/>
  <g transform="rotate(18 252 58)">
    <rect x="238" y="40" width="28" height="28" rx="6" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="6"/>
    <rect x="204" y="48" width="28" height="12" rx="4" fill="${C.matcha200}" stroke="${C.ink}" stroke-width="5"/>
    <rect x="272" y="48" width="28" height="12" rx="4" fill="${C.matcha200}" stroke="${C.ink}" stroke-width="5"/>
    <path d="M252 36V22" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>
    <circle cx="252" cy="16" r="6" fill="${C.persimmon}" stroke="${C.ink}" stroke-width="4"/>
  </g>
  <path d="M266 78C284 84 292 102 284 120" fill="none" stroke="${C.persimmon}" stroke-width="6" stroke-linecap="round"/>
  <path d="M278 70C302 80 312 104 302 128" fill="none" stroke="${C.persimmon}" stroke-width="5" stroke-linecap="round" opacity="0.55"/>
  <rect x="38" y="84" width="224" height="150" rx="16" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="8"/>
  <rect x="58" y="102" width="184" height="96" rx="9" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="6"/>
  <rect x="72" y="114" width="48" height="12" rx="6" fill="${C.matcha200}"/>
  <rect x="76" y="140" width="58" height="10" rx="4" fill="${C.matcha700}"/>
  <rect x="76" y="158" width="92" height="10" rx="4" fill="${C.matcha900}" opacity="0.75"/>
  <rect x="176" y="156" width="12" height="16" rx="2" fill="${C.persimmon}" stroke="${C.ink}" stroke-width="3"/>
  <rect x="132" y="234" width="36" height="18" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="7"/>
  <rect x="92" y="250" width="116" height="16" rx="8" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="7"/>
  <g transform="rotate(-6 92 268)">
    <rect x="22" y="250" width="136" height="30" rx="8" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="6"/>
    <g fill="${C.matcha300}">
      <rect x="34" y="258" width="14" height="12" rx="3"/><rect x="54" y="258" width="14" height="12" rx="3"/><rect x="74" y="258" width="14" height="12" rx="3"/><rect x="94" y="258" width="14" height="12" rx="3"/><rect x="114" y="258" width="28" height="12" rx="3"/>
    </g>
    <rect x="36" y="273" width="106" height="4" rx="2" fill="${C.inkMuted}" opacity="0.35"/>
  </g>`;
}

function motifDoiSong() {
  return `
  <ellipse cx="150" cy="284" rx="114" ry="13" fill="${C.paperSunk}"/>
  <g transform="translate(14 0)">
    <path d="M232 122C222 106 238 96 228 78" fill="none" stroke="${C.inkMuted}" stroke-width="6" stroke-linecap="round"/>
    <path d="M250 130C240 114 256 104 246 86" fill="none" stroke="${C.inkMuted}" stroke-width="6" stroke-linecap="round"/>
    <path d="M70 174C36 172 30 214 68 220" fill="none" stroke="${C.ink}" stroke-width="14" stroke-linecap="round"/>
    <path d="M226 174C252 168 262 148 258 126 242 132 228 144 220 158" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round"/>
    <ellipse cx="158" cy="190" rx="72" ry="60" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="8"/>
    <path d="M108 162C122 132 194 132 208 162Z" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round"/>
    <circle cx="158" cy="134" r="11" fill="${C.persimmon}" stroke="${C.ink}" stroke-width="6"/>
    <path d="M96 190C110 206 206 206 220 190" fill="none" stroke="${C.matcha300}" stroke-width="7" stroke-linecap="round"/>
    <g transform="translate(216 232)">
      <ellipse cx="0" cy="32" rx="38" ry="9" fill="${C.paper}" stroke="${C.ink}" stroke-width="6"/>
      <path d="M-28 4H28C28 24 14 34 0 34S-28 24 -28 4Z" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="7" stroke-linejoin="round"/>
      <ellipse cx="0" cy="4" rx="28" ry="8" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="6"/>
    </g>
  </g>
  <g transform="translate(44 246) scale(0.8)">
    <path d="M-24 12H24L17 46H-17Z" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="7" stroke-linejoin="round"/>
    <rect x="-28" y="6" width="56" height="12" rx="5" fill="${C.hojicha600}" stroke="${C.ink}" stroke-width="6"/>
    <path d="M0 8V-20" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>
    <path d="M0 -6C-22 -12 -30 -30 -24 -46 -6 -42 6 -26 2 -8Z" fill="${C.matcha700}" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round"/>
    <path d="M2 -8C22 -18 32 -38 28 -54 10 -48 -2 -30 2 -8Z" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round"/>
  </g>`;
}

function motifGocNhin() {
  return `
  <ellipse cx="150" cy="282" rx="114" ry="13" fill="${C.paperSunk}"/>
  <g transform="rotate(-4 148 186)">
    <rect x="32" y="84" width="116" height="180" rx="9" fill="${C.matcha700}" stroke="${C.ink}" stroke-width="8"/>
    <rect x="152" y="84" width="116" height="180" rx="9" fill="${C.matcha700}" stroke="${C.ink}" stroke-width="8"/>
    <rect x="46" y="98" width="102" height="152" rx="5" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="6"/>
    <rect x="152" y="98" width="102" height="152" rx="5" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="6"/>
    <g fill="${C.inkMuted}" opacity="0.5">
      <rect x="62" y="122" width="68" height="7" rx="3.5"/><rect x="62" y="138" width="58" height="7" rx="3.5"/><rect x="62" y="154" width="64" height="7" rx="3.5"/><rect x="62" y="170" width="48" height="7" rx="3.5"/><rect x="62" y="186" width="60" height="7" rx="3.5"/>
      <rect x="168" y="122" width="68" height="7" rx="3.5"/><rect x="168" y="138" width="52" height="7" rx="3.5"/><rect x="168" y="154" width="62" height="7" rx="3.5"/><rect x="168" y="170" width="58" height="7" rx="3.5"/><rect x="168" y="186" width="42" height="7" rx="3.5"/>
    </g>
    <rect x="62" y="206" width="52" height="8" rx="4" fill="${C.matcha700}"/>
    <rect x="168" y="206" width="56" height="8" rx="4" fill="${C.persimmon}"/>
    <g fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="5">
      <ellipse cx="150" cy="118" rx="11" ry="7"/><ellipse cx="150" cy="150" rx="11" ry="7"/><ellipse cx="150" cy="182" rx="11" ry="7"/><ellipse cx="150" cy="214" rx="11" ry="7"/>
    </g>
  </g>
  <g transform="rotate(32 228 196)">
    <rect x="216" y="104" width="22" height="120" rx="11" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="7"/>
    <rect x="240" y="118" width="7" height="42" rx="3.5" fill="${C.persimmon}" stroke="${C.ink}" stroke-width="4"/>
    <rect x="216" y="220" width="22" height="16" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="6"/>
    <path d="M216 236H238L227 272Z" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round"/>
    <path d="M227 248V264" fill="none" stroke="${C.ink}" stroke-width="3"/>
  </g>`;
}

/* -------------------------------------------------------------------------- */
/* Mini glyph cho pattern (hệ toạ độ quanh tâm 0,0)                           */
/* -------------------------------------------------------------------------- */

function miniThoiCuoc() {
  return `<rect x="-24" y="-20" width="34" height="38" rx="3" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="4"/>
  <path d="M-16 -12H2M-16 -4H0M-16 4H-2M-16 12H-6" fill="none" stroke="${C.inkMuted}" stroke-width="3" stroke-linecap="round"/>
  <circle cx="18" cy="12" r="12" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="4"/>
  <path d="M18 12V4M18 12L24 16" fill="none" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>`;
}

function miniVanHoa() {
  return `<path d="M0 -4C-8 -12 -18 -12 -24 -8V14C-18 10 -8 10 0 18Z" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M0 -4C8 -12 18 -12 24 -8V14C18 10 8 10 0 18Z" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M-8 2H-18M-8 8H-16M8 2H18M8 8H16" fill="none" stroke="${C.inkMuted}" stroke-width="3" stroke-linecap="round"/>
  <path d="M0 -10V-22" fill="none" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="0" cy="-27" rx="9" ry="10" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="3"/>`;
}

function miniCongNghe() {
  return `<rect x="-24" y="-24" width="44" height="32" rx="5" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="4"/>
  <rect x="-17" y="-17" width="30" height="18" rx="3" fill="${C.matcha300}"/>
  <path d="M-12 -12H-2M-12 -6H6" fill="none" stroke="${C.matcha700}" stroke-width="3" stroke-linecap="round"/>
  <path d="M-2 8V16M-12 20H8M-16 20V16M12 20V16" fill="none" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/>
  <circle cx="24" cy="-24" r="5" fill="${C.persimmon}"/>`;
}

function miniDoiSong() {
  return `<ellipse cx="0" cy="16" rx="24" ry="6" fill="${C.paper}" stroke="${C.ink}" stroke-width="3"/>
  <path d="M-17 0H17C17 12 9 18 0 18S-17 12 -17 0Z" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>
  <ellipse cx="0" cy="0" rx="17" ry="5" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="3"/>
  <path d="M-6 -8C-10 -14 -4 -18 -8 -26M6 -8C2 -14 8 -18 4 -26" fill="none" stroke="${C.inkMuted}" stroke-width="3" stroke-linecap="round"/>
  <path d="M22 8C32 6 34 -4 30 -12 24 -8 20 -2 22 8Z" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round"/>`;
}

function miniGocNhin() {
  return `<rect x="-24" y="-18" width="36" height="42" rx="4" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="4"/>
  <path d="M-24 -6H12M-24 6H12M-24 18H12" fill="none" stroke="${C.inkMuted}" stroke-width="3" stroke-linecap="round"/>
  <path d="M22 -22L26 -4 22 18" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>
  <path d="M22 18L18 28 23 24Z" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round"/>
  <circle cx="22" cy="-24" r="5" fill="${C.persimmon}"/>`;
}

function miniClock() {
  return `<circle cx="0" cy="0" r="17" fill="${C.kinako200}" stroke="${C.ink}" stroke-width="4"/>
  <path d="M0 0V-9M0 0L8 5" fill="none" stroke="${C.ink}" stroke-width="3.5" stroke-linecap="round"/>`;
}

function miniLantern() {
  return `<path d="M0 -26V-18" fill="none" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="0" cy="-2" rx="15" ry="16" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="4"/>
  <path d="M-12 -2C-6 -8 6 -8 12 -2M-11 6C-5 10 5 10 11 6" fill="none" stroke="${C.hojicha600}" stroke-width="3" stroke-linecap="round"/>
  <path d="M0 14V26" fill="none" stroke="${C.persimmon}" stroke-width="3" stroke-linecap="round"/>`;
}

function miniSatellite() {
  return `<g transform="rotate(-18)">
  <rect x="-10" y="-9" width="20" height="18" rx="4" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="4"/>
  <rect x="-30" y="-6" width="16" height="12" rx="3" fill="${C.matcha200}" stroke="${C.ink}" stroke-width="3"/>
  <rect x="14" y="-6" width="16" height="12" rx="3" fill="${C.matcha200}" stroke="${C.ink}" stroke-width="3"/>
  <path d="M0 -10V-22" fill="none" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>
  <circle cx="0" cy="-25" r="5" fill="${C.persimmon}"/>
  </g>`;
}

function miniLeaf() {
  return `<path d="M-16 14C-18 -4 -8 -18 12 -22 16 -4 8 10 -8 16Z" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M-14 12C-6 2 2 -8 10 -18" fill="none" stroke="${C.matcha700}" stroke-width="3" stroke-linecap="round"/>
  <path d="M18 10C24 2 30 0 34 -4" fill="none" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>
  <circle cx="22" cy="16" r="4" fill="${C.persimmon}"/>`;
}

function miniDialogue() {
  return `<rect x="-20" y="-16" width="40" height="26" rx="8" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="4"/>
  <path d="M-6 14L0 24 6 14" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M-10 -4H10M-10 4H4" fill="none" stroke="${C.inkMuted}" stroke-width="3" stroke-linecap="round"/>`;
}

/* -------------------------------------------------------------------------- */
/* Patterns 160×160 (tile tự chứa, lặp liền mạch)                             */
/* -------------------------------------------------------------------------- */

function patternTile({ primary, secondary }) {
  return `
  <g transform="translate(42 44) rotate(-8) scale(0.82)">${primary()}</g>
  <g transform="translate(118 116) rotate(9) scale(0.82)">${secondary()}</g>
  <g fill="${C.matcha500}" opacity="0.5">
    <circle cx="128" cy="36" r="4"/><circle cx="140" cy="54" r="2.5"/><circle cx="28" cy="120" r="3.5"/><circle cx="56" cy="140" r="2.5"/>
  </g>
  <circle cx="80" cy="82" r="3" fill="${C.persimmon}" opacity="0.8"/>
  <path d="M12 86H20M146 70H154M66 150V158" fill="none" stroke="${C.inkMuted}" stroke-width="2.5" stroke-linecap="round" opacity="0.5"/>`;
}

/* -------------------------------------------------------------------------- */
/* 5 cover templates 1600×900 (không chứa chữ tiêu đề)                        */
/* -------------------------------------------------------------------------- */

function coverMatchaCup() {
  return `
  <rect width="1600" height="900" fill="${C.paper}"/>
  ${dotGrid({ x: 70, y: 72, cols: 10, rows: 6, gap: 26, r: 4, fill: C.hojicha300, opacity: 0.6 })}
  <circle cx="470" cy="560" r="340" fill="${C.matcha100}"/>
  ${dotGrid({ x: 1250, y: 726, cols: 11, rows: 5, gap: 28, r: 5, fill: C.matcha300, opacity: 0.55 })}
  <path d="M0 792L58 782 122 798 190 784 262 796 334 782 410 794 486 780 560 796 636 782 712 794 790 780 866 796 942 782 1018 794 1094 780 1170 796 1246 782 1322 794 1398 780 1474 796 1550 782 1600 790V900H0Z" fill="${C.paperSunk}" stroke="${C.ink}" stroke-width="6"/>
  <ellipse cx="500" cy="782" rx="322" ry="56" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="12"/>
  <path d="M252 556H748C748 700 640 762 500 762S252 700 252 556Z" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="12" stroke-linejoin="round"/>
  <ellipse cx="500" cy="556" rx="248" ry="56" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="12"/>
  <path d="M318 566C396 604 604 604 682 566" fill="none" stroke="${C.matcha200}" stroke-width="12" stroke-linecap="round"/>
  <path d="M376 454C350 398 398 356 372 292 342 246 384 202 364 154" fill="none" stroke="${C.inkMuted}" stroke-width="12" stroke-linecap="round"/>
  <path d="M500 428C472 372 520 330 494 266 466 222 506 178 488 132" fill="none" stroke="${C.inkMuted}" stroke-width="12" stroke-linecap="round"/>
  <path d="M616 454C590 398 638 356 612 292 584 246 626 202 606 154" fill="none" stroke="${C.inkMuted}" stroke-width="12" stroke-linecap="round"/>
  <g transform="rotate(-6 1040 642)">
    <path d="M1150 660L1516 750" fill="none" stroke="${C.ink}" stroke-width="40" stroke-linecap="round"/>
    <path d="M1150 660L1510 748" fill="none" stroke="${C.matcha300}" stroke-width="22" stroke-linecap="round"/>
    <ellipse cx="1016" cy="642" rx="164" ry="96" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="12"/>
    <ellipse cx="1016" cy="646" rx="128" ry="66" fill="${C.kinako200}" stroke="${C.ink}" stroke-width="6"/>
  </g>
  ${motif(motifDoiSong, { x: 893, y: 467, scale: 0.82, rotate: -6 })}`;
}

function coverPaperCollage() {
  return `
  <rect width="1600" height="900" fill="${C.paper}"/>
  ${dotGrid({ x: 90, y: 690, cols: 12, rows: 6, gap: 24, r: 4, fill: C.hojicha300, opacity: 0.55 })}
  <g transform="rotate(-5 1280 450)">
    <path d="${tornPanelPath(1010, 56, 560, 800)}" fill="${C.matcha100}" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round"/>
  </g>
  <g transform="rotate(5 1230 480)">
    <path d="${tornPanelPath(950, 120, 570, 730)}" fill="${C.kinako200}" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round"/>
  </g>
  <g transform="rotate(-2 1040 480)">
    <path d="${tornPanelPath(780, 210, 530, 560)}" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="10" stroke-linejoin="round"/>
  </g>
  <g transform="rotate(-32 874 250)">
    <rect x="780" y="222" width="190" height="54" rx="4" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="6"/>
    <path d="M792 234V264M812 234V264M832 234V264M852 234V264M872 234V264M892 234V264M912 234V264M932 234V264M952 234V264" fill="none" stroke="${C.matcha700}" stroke-width="4" opacity="0.55"/>
  </g>
  <g transform="rotate(24 1376 738)">
    <rect x="1288" y="712" width="176" height="52" rx="4" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="6"/>
    <path d="M1302 724V752M1322 724V752M1342 724V752M1362 724V752M1382 724V752M1402 724V752M1422 724V752M1442 724V752" fill="none" stroke="${C.hojicha600}" stroke-width="4" opacity="0.55"/>
  </g>
  ${motif(motifVanHoa, { x: 838, y: 300, scale: 1.28, rotate: 3 })}
  <g fill="${C.matcha500}" opacity="0.55">
    <circle cx="1420" cy="160" r="8"/><circle cx="1454" cy="188" r="5"/><circle cx="1478" cy="150" r="4"/>
  </g>
  <circle cx="132" cy="120" r="10" fill="${C.persimmon}" opacity="0.85"/>`;
}

function coverEditorialFrame() {
  return `
  <rect width="1600" height="900" fill="${C.paper}"/>
  <rect x="40" y="40" width="1520" height="820" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="6"/>
  <rect x="72" y="72" width="1456" height="756" fill="none" stroke="${C.ink}" stroke-width="3"/>
  <g fill="${C.persimmon}">
    <rect x="56" y="56" width="22" height="22"/><rect x="1522" y="56" width="22" height="22"/><rect x="56" y="822" width="22" height="22"/><rect x="1522" y="822" width="22" height="22"/>
  </g>
  <g fill="${C.matcha700}">
    <rect x="150" y="150" width="96" height="12" rx="6"/>
    <rect x="150" y="176" width="64" height="8" rx="4" opacity="0.6"/>
  </g>
  <circle cx="1168" cy="560" r="252" fill="${C.matcha100}" stroke="${C.ink}" stroke-width="8"/>
  <circle cx="1168" cy="560" r="222" fill="none" stroke="${C.matcha300}" stroke-width="5" stroke-dasharray="4 16" stroke-linecap="round"/>
  ${motif(motifGocNhin, { x: 962, y: 358, scale: 1.38, rotate: -2 })}
  ${dotGrid({ x: 170, y: 560, cols: 9, rows: 5, gap: 22, r: 3.5, fill: C.matcha500, opacity: 0.4 })}
  <path d="M150 700H520" fill="none" stroke="${C.ink}" stroke-width="5"/>
  <g fill="${C.persimmon}"><rect x="150" y="720" width="44" height="10" rx="5"/></g>
  <g fill="${C.matcha300}">
    <rect x="206" y="720" width="24" height="10" rx="5"/><rect x="240" y="720" width="24" height="10" rx="5"/>
  </g>
  <path d="M1310 790H1450" fill="none" stroke="${C.inkMuted}" stroke-width="4" stroke-linecap="round"/>`;
}

function coverPatternMotif() {
  const tile = `
    <pattern id="cover-pattern-motif-tile" width="160" height="160" patternUnits="userSpaceOnUse">
      ${patternTile({ primary: miniCongNghe, secondary: miniSatellite })}
    </pattern>`;
  return `
  <defs>${tile}</defs>
  <rect width="1600" height="900" fill="${C.paper}"/>
  <rect width="1600" height="900" fill="url(#cover-pattern-motif-tile)" opacity="0.55"/>
  <path d="${tornPanelPath(80, 138, 720, 630)}" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round"/>
  <circle cx="1150" cy="468" r="350" fill="${C.kinako200}" stroke="${C.ink}" stroke-width="8"/>
  <circle cx="1150" cy="468" r="316" fill="none" stroke="${C.matcha300}" stroke-width="5" stroke-dasharray="4 18" stroke-linecap="round"/>
  ${motif(motifCongNghe, { x: 900, y: 236, scale: 1.46 })}
  <g transform="rotate(-18 760 186)">
    <rect x="694" y="164" width="132" height="42" rx="4" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="6"/>
  </g>
  ${dotGrid({ x: 812, y: 664, cols: 6, rows: 4, gap: 22, r: 4, fill: C.hojicha600, opacity: 0.5 })}`;
}

function coverTypographicPoster() {
  return `
  <rect width="1600" height="900" fill="${C.paper}"/>
  ${dotGrid({ x: 96, y: 648, cols: 10, rows: 5, gap: 28, r: 5, fill: C.matcha300, opacity: 0.6 })}
  <rect x="0" y="34" width="1600" height="24" fill="${C.matcha700}"/>
  <rect x="0" y="842" width="1600" height="24" fill="${C.matcha700}"/>
  <g transform="translate(1190 556) scale(1.75) translate(-256.1 -404.4)"><path d="${AT_GLYPH}" fill="${C.matcha200}"/></g>
  ${motif(motifThoiCuoc, { x: 1040, y: 486, scale: 1.18, rotate: 2 })}
  <rect x="140" y="132" width="84" height="84" fill="${C.persimmon}"/>
  <g transform="translate(182 174) scale(0.92) translate(-256.1 -404.4)"><path d="${AT_GLYPH}" fill="${C.paperRaised}"/></g>
  <rect x="252" y="146" width="560" height="18" rx="7" fill="${C.ink}"/>
  <rect x="252" y="180" width="300" height="10" rx="5" fill="${C.inkMuted}" opacity="0.6"/>
  <path d="M140 586H1030" fill="none" stroke="${C.ink}" stroke-width="10" stroke-linecap="round"/>
  <rect x="140" y="612" width="120" height="12" rx="6" fill="${C.matcha700}"/>
  <rect x="276" y="612" width="64" height="12" rx="6" fill="${C.matcha300}"/>
  <rect x="356" y="612" width="40" height="12" rx="6" fill="${C.persimmon}"/>
  <path d="M140 708C260 684 400 732 520 708S760 684 880 708" fill="none" stroke="${C.hojicha300}" stroke-width="8" stroke-linecap="round" opacity="0.8"/>`;
}

/* -------------------------------------------------------------------------- */
/* Covers, spots, patterns — khai báo theo thứ tự xuất                        */
/* -------------------------------------------------------------------------- */

const COVERS = [
  {
    id: "matcha-cup",
    title: "Bìa Matcha cup — chén matcha lớn bốc hơi, thìa giấy mang motif Đời sống",
    build: coverMatchaCup,
  },
  {
    id: "paper-collage",
    title: "Bìa Paper collage — ba lớp giấy xé, băng keo giấy và motif Văn hoá – Nghệ thuật",
    build: coverPaperCollage,
  },
  {
    id: "editorial-frame",
    title: "Bìa Editorial frame — khung kép mảnh, lề rộng và motif Góc nhìn ở giữa",
    build: coverEditorialFrame,
  },
  {
    id: "pattern-motif",
    title: "Bìa Pattern + motif — nền hoạ tiết công nghệ lặp đều, motif lớn lệch tâm",
    build: coverPatternMotif,
  },
  {
    id: "typographic-poster",
    title: "Bìa Typographic poster — dải tiêu đề lớn, ký hiệu @ và motif Thời cuộc",
    build: coverTypographicPoster,
  },
];

const SPOTS = [
  { slug: "thoi-cuoc", title: "Tờ báo gấp bên chiếc đồng hồ quả quýt", build: motifThoiCuoc },
  {
    slug: "van-hoa-nghe-thuat",
    title: "Sách mở dưới chiếc đèn lồng giấy",
    build: motifVanHoa,
  },
  { slug: "cong-nghe", title: "Máy tính retro kèm vệ tinh giấy", build: motifCongNghe },
  { slug: "doi-song", title: "Ấm trà, chén matcha và chậu cây", build: motifDoiSong },
  { slug: "goc-nhin", title: "Sổ tay mở cùng bút máy", build: motifGocNhin },
];

const PATTERNS = [
  {
    slug: "thoi-cuoc",
    title: "Hoạ tiết Thời cuộc — tờ báo và đồng hồ quả quýt",
    primary: miniThoiCuoc,
    secondary: miniClock,
  },
  {
    slug: "van-hoa-nghe-thuat",
    title: "Hoạ tiết Văn hoá – Nghệ thuật — sách mở và đèn lồng giấy",
    primary: miniVanHoa,
    secondary: miniLantern,
  },
  {
    slug: "cong-nghe",
    title: "Hoạ tiết Công nghệ — máy tính retro và vệ tinh giấy",
    primary: miniCongNghe,
    secondary: miniSatellite,
  },
  {
    slug: "doi-song",
    title: "Hoạ tiết Đời sống — chén trà và lá matcha",
    primary: miniDoiSong,
    secondary: miniLeaf,
  },
  {
    slug: "goc-nhin",
    title: "Hoạ tiết Góc nhìn — sổ tay và khung thoại giấy",
    primary: miniGocNhin,
    secondary: miniDialogue,
  },
];

/* -------------------------------------------------------------------------- */
/* Xuất file                                                                  */
/* -------------------------------------------------------------------------- */

function write(file, content) {
  writeFileSync(file, content, "utf8");
}

async function main() {
  for (const dir of [outDir, coverDir, spotDir, patternDir]) mkdirSync(dir, { recursive: true });
  console.log("illustrations:build — ghi cover, spot, pattern…");

  for (const cover of COVERS) {
    const svgPath = path.join(coverDir, `cover-${cover.id}.svg`);
    write(
      svgPath,
      svgDocument({ width: 1600, height: 900, title: cover.title, children: cover.build() }),
    );
    const ogPath = path.join(coverDir, `cover-${cover.id}-og.png`);
    await sharp(svgPath)
      .resize(1200, 630, { fit: "cover", position: "centre" })
      .png({ compressionLevel: 9, palette: true, colours: 96, quality: 92 })
      .toFile(ogPath);
    console.log(`  cover-${cover.id}.svg + cover-${cover.id}-og.png`);
  }

  for (const spot of SPOTS) {
    const ring = `
  <circle cx="160" cy="160" r="150" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="10"/>
  <circle cx="160" cy="160" r="132" fill="none" stroke="${C.matcha200}" stroke-width="4" stroke-dasharray="4 14" stroke-linecap="round"/>
  <g transform="translate(18 22) scale(0.97)">${spot.build()}</g>`;
    write(
      path.join(spotDir, `spot-${spot.slug}.svg`),
      svgDocument({ width: 320, height: 320, title: spot.title, children: ring }),
    );
  }

  for (const sample of PATTERNS) {
    write(
      path.join(patternDir, `pattern-${sample.slug}.svg`),
      svgDocument({
        width: 160,
        height: 160,
        title: sample.title,
        children: patternTile({ primary: sample.primary, secondary: sample.secondary }),
      }),
    );
  }

  console.log("illustrations:build — xong.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
