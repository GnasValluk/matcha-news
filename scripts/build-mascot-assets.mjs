#!/usr/bin/env node
/**
 * Sinh bộ SVG gốc cho linh vật Matchi (P1-05) vào public/mascot/ + PNG face 512/1024.
 * Chạy: pnpm mascot:build
 *
 * Chỉ dùng hình học phẳng + màu primitive trong tokens.css; không raster nhúng,
 * không text (glyph @ mượn từ public/brand/app-icon.svg), không URL ngoài.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public", "mascot");

const C = {
  ink: "#1F2A22",
  inkMuted: "#536257",
  paper: "#F7F2E7",
  paperRaised: "#FCF8EF",
  paperSunk: "#EEE7D7",
  matcha100: "#E4EDD7",
  matcha200: "#C9D9B7",
  matcha300: "#A9C293",
  matcha500: "#6F9461",
  matcha700: "#36573F",
  hojicha300: "#D8B48F",
  hojicha600: "#8A5A3C",
  kinako200: "#EFE0C2",
  persimmon: "#B14A38",
  persimmon300: "#E58A77",
};

const appIcon = readFileSync(path.join(root, "public", "brand", "app-icon.svg"), "utf8");
const AT_GLYPH = /<path d="([^"]+)" fill="#B14A38"\/>/.exec(appIcon)?.[1];
if (!AT_GLYPH) throw new Error("Không tìm thấy glyph @ trong public/brand/app-icon.svg");

/* -------------------------------------------------------------------------- */
/* Matchi base                                                               */
/* -------------------------------------------------------------------------- */

const BODY_PATH =
  "M256 142C354 142 414 214 414 306 414 392 352 448 256 448 160 448 98 392 98 306 98 214 158 142 256 142Z";
const BODY_LIGHT =
  "M150 246C176 196 222 174 274 180 236 202 198 236 176 288 160 282 148 266 150 246Z";
const BODY_SHADE =
  "M332 428C372 402 394 356 394 302 380 344 350 388 302 418 292 424 302 436 332 428Z";
const APRON_PATH = "M188 392C220 406 292 406 324 392L340 438C300 456 212 456 172 438Z";

function sprout({ tilt = 0, stretch = 1, droop = 0 } = {}) {
  const transform = `rotate(${tilt} 264 150) translate(0 ${droop}) translate(264 150) scale(1 ${stretch}) translate(-264 -150)`;
  return `<g transform="${transform}">
    <path d="M256 152C256 124 258 102 264 82" fill="none" stroke="${C.ink}" stroke-width="17" stroke-linecap="round"/>
    <path d="M256 152C256 124 258 102 264 82" fill="none" stroke="${C.matcha700}" stroke-width="7" stroke-linecap="round"/>
    <path d="M263 102C240 72 206 64 176 72 188 100 218 118 263 114Z" fill="${C.matcha700}" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round"/>
    <path d="M248 98C226 86 210 80 194 78" fill="none" stroke="${C.matcha200}" stroke-width="4" stroke-linecap="round"/>
    <path d="M264 98C288 68 322 60 352 68 340 96 310 114 264 110Z" fill="${C.matcha700}" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round"/>
    <path d="M280 94C302 82 318 76 334 74" fill="none" stroke="${C.matcha200}" stroke-width="4" stroke-linecap="round"/>
  </g>`;
}

function arm(d) {
  return `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="34" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="${C.matcha300}" stroke-width="18" stroke-linecap="round"/>`;
}

const ARMS = {
  rest: ["M112 326C80 338 64 366 74 398", "M400 326C432 338 448 366 438 398"],
  wave: ["M112 326C80 338 64 366 74 398", "M400 322C434 306 452 276 444 242"],
  out: ["M112 326C78 322 56 300 50 270", "M400 326C434 322 456 300 462 270"],
  hips: [
    "M110 322C72 330 52 362 70 390C80 404 98 406 110 396",
    "M402 322C440 330 460 362 442 390C432 404 414 406 402 396",
  ],
  none: [],
};

function faceCurious() {
  return `
    <ellipse cx="198" cy="294" rx="20" ry="26" fill="${C.ink}"/>
    <ellipse cx="314" cy="294" rx="20" ry="26" fill="${C.ink}"/>
    <circle cx="192" cy="284" r="6.5" fill="${C.paper}"/>
    <circle cx="308" cy="284" r="6.5" fill="${C.paper}"/>
    <ellipse cx="154" cy="346" rx="26" ry="13" fill="${C.kinako200}"/>
    <ellipse cx="358" cy="346" rx="26" ry="13" fill="${C.kinako200}"/>
    <path d="M236 340C246 354 266 354 276 340" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>`;
}

function faceHappy() {
  return `
    <path d="M174 298Q198 268 222 298" fill="none" stroke="${C.ink}" stroke-width="11" stroke-linecap="round"/>
    <path d="M290 298Q314 268 338 298" fill="none" stroke="${C.ink}" stroke-width="11" stroke-linecap="round"/>
    <ellipse cx="150" cy="344" rx="28" ry="15" fill="${C.kinako200}"/>
    <ellipse cx="362" cy="344" rx="28" ry="15" fill="${C.kinako200}"/>
    <path d="M226 332Q256 376 286 332Z" fill="${C.ink}" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round"/>
    <ellipse cx="256" cy="352" rx="11" ry="6" fill="${C.persimmon300}"/>`;
}

function faceFocused() {
  return `
    <path d="M170 258L216 272" fill="none" stroke="${C.ink}" stroke-width="9" stroke-linecap="round"/>
    <path d="M342 258L296 272" fill="none" stroke="${C.ink}" stroke-width="9" stroke-linecap="round"/>
    <ellipse cx="198" cy="300" rx="16" ry="20" fill="${C.ink}"/>
    <ellipse cx="314" cy="300" rx="16" ry="20" fill="${C.ink}"/>
    <circle cx="193" cy="292" r="5.5" fill="${C.paper}"/>
    <circle cx="309" cy="292" r="5.5" fill="${C.paper}"/>
    <ellipse cx="158" cy="348" rx="22" ry="11" fill="${C.kinako200}"/>
    <ellipse cx="354" cy="348" rx="22" ry="11" fill="${C.kinako200}"/>
    <path d="M240 346H272" fill="none" stroke="${C.ink}" stroke-width="9" stroke-linecap="round"/>`;
}

function faceThoughtful() {
  return `
    <path d="M174 254Q198 242 218 258" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>
    <path d="M298 258Q316 248 336 256" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>
    <ellipse cx="200" cy="294" rx="18" ry="24" fill="${C.ink}"/>
    <ellipse cx="316" cy="294" rx="18" ry="24" fill="${C.ink}"/>
    <circle cx="198" cy="284" r="6" fill="${C.paper}"/>
    <circle cx="314" cy="284" r="6" fill="${C.paper}"/>
    <ellipse cx="156" cy="348" rx="24" ry="12" fill="${C.kinako200}"/>
    <ellipse cx="356" cy="348" rx="24" ry="12" fill="${C.kinako200}"/>
    <path d="M238 344Q247 338 256 344T274 344" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>`;
}

function faceSleepy() {
  return `
    <path d="M174 296Q198 314 222 296" fill="none" stroke="${C.ink}" stroke-width="11" stroke-linecap="round"/>
    <path d="M290 296Q314 314 338 296" fill="none" stroke="${C.ink}" stroke-width="11" stroke-linecap="round"/>
    <ellipse cx="156" cy="346" rx="25" ry="13" fill="${C.kinako200}"/>
    <ellipse cx="356" cy="346" rx="25" ry="13" fill="${C.kinako200}"/>
    <ellipse cx="256" cy="348" rx="14" ry="18" fill="${C.ink}"/>`;
}

function faceSurprised() {
  return `
    <path d="M170 232Q196 220 222 230" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>
    <path d="M290 230Q316 220 342 232" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>
    <circle cx="196" cy="288" r="34" fill="${C.paper}" stroke="${C.ink}" stroke-width="9"/>
    <circle cx="316" cy="288" r="34" fill="${C.paper}" stroke="${C.ink}" stroke-width="9"/>
    <circle cx="196" cy="288" r="15" fill="${C.ink}"/>
    <circle cx="316" cy="288" r="15" fill="${C.ink}"/>
    <circle cx="191" cy="282" r="5" fill="${C.paper}"/>
    <circle cx="311" cy="282" r="5" fill="${C.paper}"/>
    <ellipse cx="152" cy="350" rx="22" ry="11" fill="${C.kinako200}"/>
    <ellipse cx="360" cy="350" rx="22" ry="11" fill="${C.kinako200}"/>
    <ellipse cx="256" cy="350" rx="14" ry="18" fill="${C.ink}"/>`;
}

function faceProud() {
  return `
    <path d="M174 300Q198 274 222 300" fill="none" stroke="${C.ink}" stroke-width="11" stroke-linecap="round"/>
    <path d="M290 300Q314 274 338 300" fill="none" stroke="${C.ink}" stroke-width="11" stroke-linecap="round"/>
    <ellipse cx="152" cy="346" rx="27" ry="14" fill="${C.kinako200}"/>
    <ellipse cx="360" cy="346" rx="27" ry="14" fill="${C.kinako200}"/>
    <path d="M232 340Q256 366 280 340" fill="none" stroke="${C.ink}" stroke-width="9" stroke-linecap="round"/>`;
}

function faceApologetic() {
  return `
    <path d="M172 268Q192 252 218 256" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>
    <path d="M340 268Q320 252 294 256" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>
    <ellipse cx="190" cy="298" rx="18" ry="24" fill="${C.ink}"/>
    <ellipse cx="306" cy="298" rx="18" ry="24" fill="${C.ink}"/>
    <circle cx="184" cy="288" r="6" fill="${C.paper}"/>
    <circle cx="300" cy="288" r="6" fill="${C.paper}"/>
    <ellipse cx="154" cy="348" rx="23" ry="12" fill="${C.kinako200}"/>
    <ellipse cx="354" cy="348" rx="23" ry="12" fill="${C.kinako200}"/>
    <path d="M232 346Q244 336 256 344T282 342" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>
    <path d="M352 196C368 218 372 236 356 244 340 236 342 218 352 196Z" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="7" stroke-linejoin="round"/>`;
}

function focusedExtras() {
  return `
    <path d="M112 326C80 338 64 366 74 398" fill="none" stroke="${C.ink}" stroke-width="34" stroke-linecap="round"/>
    <path d="M112 326C80 338 64 366 74 398" fill="none" stroke="${C.matcha300}" stroke-width="18" stroke-linecap="round"/>
    <path d="M392 352C416 350 428 336 414 312" fill="none" stroke="${C.ink}" stroke-width="34" stroke-linecap="round"/>
    <path d="M392 352C416 350 428 336 414 312" fill="none" stroke="${C.matcha300}" stroke-width="18" stroke-linecap="round"/>
    <g transform="rotate(14 438 300)">
      <path d="M432 340L432 266" fill="none" stroke="${C.ink}" stroke-width="20" stroke-linecap="round"/>
      <path d="M432 340L432 266" fill="none" stroke="${C.hojicha300}" stroke-width="10" stroke-linecap="round"/>
      <ellipse cx="432" cy="236" rx="27" ry="36" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="8"/>
      <ellipse cx="432" cy="234" rx="14" ry="20" fill="${C.hojicha600}"/>
    </g>
    <ellipse cx="414" cy="310" rx="21" ry="23" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="8"/>`;
}

function thoughtfulExtras() {
  return `
    <path d="M372 122C386 102 368 90 382 70" fill="none" stroke="${C.inkMuted}" stroke-width="6" stroke-linecap="round"/>
    <path d="M398 112C410 94 396 82 408 64" fill="none" stroke="${C.inkMuted}" stroke-width="6" stroke-linecap="round"/>
    <path d="M126 356C158 382 198 374 224 352" fill="none" stroke="${C.ink}" stroke-width="34" stroke-linecap="round"/>
    <path d="M126 356C158 382 198 374 224 352" fill="none" stroke="${C.matcha300}" stroke-width="18" stroke-linecap="round"/>
    <circle cx="226" cy="350" r="21" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="8"/>`;
}

function proudExtras() {
  return `
    <g transform="rotate(8 410 190)">
      <path d="M410 154Q416 180 440 188 416 196 410 222 404 196 380 188 404 180 410 154Z" fill="${C.persimmon}"/>
      <path d="M446 146Q449 158 460 161 449 164 446 176 443 164 432 161 443 158 446 146Z" fill="${C.kinako200}" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/>
    </g>`;
}

function waveExtras() {
  return `
    <path d="M460 226L476 218" fill="none" stroke="${C.inkMuted}" stroke-width="6" stroke-linecap="round"/>
    <path d="M462 244L480 248" fill="none" stroke="${C.inkMuted}" stroke-width="6" stroke-linecap="round"/>`;
}

/**
 * Vẽ Matchi đầy đủ trong hệ toạ độ 512×560.
 * backArms/frontExtras cho phép biểu cảm chồng tay hoặc cầm đồ.
 */
function renderMatchi({
  face = faceCurious,
  tilt = 0,
  sproutOptions = {},
  arms = "rest",
  frontArms = [],
  extras = "",
  shadow = true,
} = {}) {
  const backArmPaths = ARMS[arms] ?? [];
  return `${shadow ? `<ellipse cx="256" cy="494" rx="158" ry="20" fill="${C.paperSunk}"/>` : ""}
  <g transform="rotate(${tilt} 256 440)">
    ${backArmPaths.map(arm).join("\n    ")}
    <ellipse cx="192" cy="466" rx="38" ry="22" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="9"/>
    <ellipse cx="320" cy="466" rx="38" ry="22" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="9"/>
    ${sprout(sproutOptions)}
    <path d="${BODY_PATH}" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="10" stroke-linejoin="round"/>
    <path d="${BODY_LIGHT}" fill="${C.matcha200}"/>
    <path d="${BODY_SHADE}" fill="${C.matcha500}"/>
    <path d="${APRON_PATH}" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round"/>
    <path d="${AT_GLYPH}" fill="${C.persimmon}"/>
    ${face()}
    ${frontArms.map(arm).join("\n    ")}
    ${extras}
  </g>`;
}

function faceOnly() {
  return `
    ${sprout({})}
    <path d="${BODY_PATH}" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="10" stroke-linejoin="round"/>
    <path d="${BODY_LIGHT}" fill="${C.matcha200}"/>
    <path d="${BODY_SHADE}" fill="${C.matcha500}"/>
    <path d="${APRON_PATH}" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round"/>
    <path d="${AT_GLYPH}" fill="${C.persimmon}"/>
    ${faceCurious()}`;
}

/* -------------------------------------------------------------------------- */
/* SVG wrapper                                                               */
/* -------------------------------------------------------------------------- */

function svgDocument({ width, height, title, children }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}">
  <title>${title}</title>
${children}
</svg>
`;
}

const EXPRESSIONS = [
  {
    id: "curious",
    title: "Matchi tò mò — mắt mở tròn, mầm trà vươn nhẹ",
    src: "matchi-exp-curious.svg",
    build: () =>
      renderMatchi({
        face: faceCurious,
        tilt: -2,
        sproutOptions: { tilt: -4 },
        arms: "rest",
      }),
  },
  {
    id: "happy",
    title: "Matchi vui — mắt cong, má hồng, tay vẫy chào",
    src: "matchi-exp-happy.svg",
    build: () =>
      renderMatchi({
        face: faceHappy,
        tilt: 2,
        sproutOptions: { tilt: 7 },
        arms: "wave",
        extras: waveExtras(),
      }),
  },
  {
    id: "focused",
    title: "Matchi tập trung — mắt nheo, cầm thìa gỗ khuấy trà",
    src: "matchi-exp-focused.svg",
    build: () =>
      renderMatchi({
        face: faceFocused,
        sproutOptions: { tilt: -1 },
        arms: "none",
        extras: focusedExtras(),
      }),
  },
  {
    id: "thoughtful",
    title: "Matchi suy tư — tay chống cằm, hơi trà cuộn trên đầu",
    src: "matchi-exp-thoughtful.svg",
    build: () =>
      renderMatchi({
        face: faceThoughtful,
        tilt: -3,
        sproutOptions: { tilt: -9 },
        arms: "rest",
        extras: thoughtfulExtras(),
      }),
  },
  {
    id: "sleepy",
    title: "Matchi buồn ngủ — mắt lim dim, ngáp, mầm trà rũ",
    src: "matchi-exp-sleepy.svg",
    build: () =>
      renderMatchi({
        face: faceSleepy,
        tilt: 5,
        sproutOptions: { tilt: 26, droop: 8, stretch: 0.86 },
        arms: "rest",
      }),
  },
  {
    id: "surprised",
    title: "Matchi ngạc nhiên — mắt tròn to, mầm trà dựng đứng",
    src: "matchi-exp-surprised.svg",
    build: () =>
      renderMatchi({
        face: faceSurprised,
        sproutOptions: { stretch: 1.12, tilt: 2 },
        arms: "out",
      }),
  },
  {
    id: "proud",
    title: "Matchi tự hào — mắt cong, tay chống hông, tia sáng đỏ son",
    src: "matchi-exp-proud.svg",
    build: () =>
      renderMatchi({
        face: faceProud,
        tilt: -2,
        sproutOptions: { tilt: -6, stretch: 1.06 },
        arms: "hips",
        extras: proudExtras(),
      }),
  },
  {
    id: "apologetic",
    title: "Matchi áy náy — mắt nhìn lệch, giọt mồ hôi, cười gượng",
    src: "matchi-exp-apologetic.svg",
    build: () =>
      renderMatchi({
        face: faceApologetic,
        tilt: -3,
        sproutOptions: { tilt: 16 },
        arms: "rest",
      }),
  },
];

/* -------------------------------------------------------------------------- */
/* Scene helpers                                                             */
/* -------------------------------------------------------------------------- */

const SCENE_W = 480;
const SCENE_H = 360;

function mascotAt(x, y, scale, options = {}) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">${renderMatchi(options)}</g>`;
}

function newspaper({ x, y, w, h, rotate = 0, headline = true, masthead = true }) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const pad = Math.max(10, w * 0.08);
  const lines = [];
  if (masthead) {
    lines.push(
      `<rect x="${x + pad}" y="${y + pad}" width="${w * 0.3}" height="8" rx="4" fill="${C.inkMuted}"/>`,
    );
  }
  if (headline) {
    lines.push(
      `<rect x="${x + pad}" y="${y + pad + 18}" width="${w * 0.62}" height="${Math.max(10, h * 0.12)}" rx="3" fill="${C.matcha700}"/>`,
    );
  }
  const bodyTop = y + pad + (headline ? 28 + Math.max(10, h * 0.12) : 12);
  const lineH = 6;
  const gap = Math.max(10, h * 0.1);
  let row = 0;
  while (bodyTop + row * gap < y + h - pad - lineH) {
    const ratio = row % 3 === 2 ? 0.86 : 1;
    lines.push(
      `<rect x="${x + pad}" y="${bodyTop + row * gap}" width="${(w - pad * 2) * ratio}" height="${lineH}" rx="3" fill="${C.inkMuted}"/>`,
    );
    row += 1;
  }
  return `<g transform="rotate(${rotate} ${cx} ${cy})">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="6"/>
    <path d="M${x + w * 0.26} ${y}L${x + w * 0.18} ${y + h}" fill="none" stroke="${C.inkMuted}" stroke-width="3"/>
    ${lines.join("\n    ")}
  </g>`;
}

function teaBowl({ x, y, scale = 1, rotate = 0, steam = true, saucer = true }) {
  const steamPaths = steam
    ? `<path d="M-14 -22C-2 -36 -22 -48 -8 -64" fill="none" stroke="${C.inkMuted}" stroke-width="6" stroke-linecap="round"/>
       <path d="M14 -20C26 -34 8 -46 22 -62" fill="none" stroke="${C.inkMuted}" stroke-width="6" stroke-linecap="round"/>`
    : "";
  return `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})">
    ${saucer ? `<ellipse cx="0" cy="56" rx="58" ry="10" fill="${C.paper}" stroke="${C.ink}" stroke-width="7"/>` : ""}
    <path d="M-42 0H42C42 32 24 54 0 54-24 54-42 32-42 0Z" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round"/>
    <ellipse cx="0" cy="0" rx="42" ry="12" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="8"/>
    <path d="M-24 4C-14 10 14 10 24 4" fill="none" stroke="${C.matcha200}" stroke-width="5" stroke-linecap="round"/>
    ${steamPaths}
  </g>`;
}

function groundShadow(cx, cy, rx, ry) {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${C.paperSunk}"/>`;
}

/* -------------------------------------------------------------------------- */
/* 6 scenes                                                                  */
/* -------------------------------------------------------------------------- */

function sceneHeroPeek() {
  // Matchi nhìn qua mép tờ báo lớn bên phải; chén trà bốc hơi ở góc phải.
  const m = mascotAt(-34, 74, 0.57, {
    face: faceCurious,
    tilt: 3,
    sproutOptions: { tilt: 8 },
    arms: "none",
    shadow: false,
    extras: `<path d="M400 326C432 330 462 300 470 262" fill="none" stroke="${C.ink}" stroke-width="34" stroke-linecap="round"/>
      <path d="M400 326C432 330 462 300 470 262" fill="none" stroke="${C.matcha300}" stroke-width="18" stroke-linecap="round"/>`,
  });
  return `${groundShadow(238, 334, 220, 16)}
  ${newspaper({ x: 202, y: 58, w: 228, h: 258, rotate: -4 })}
  ${m}
  ${teaBowl({ x: 447, y: 296, scale: 0.44, steam: true })}`;
}

function sceneSearchEmpty() {
  // Matchi cầm kính lúp soi bản đồ giấy; bản đồ có chấm đỏ tìm hoài chưa ra.
  return `${groundShadow(250, 330, 210, 14)}
  <g transform="rotate(-7 150 210)">
    <rect x="28" y="118" width="232" height="170" rx="5" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="7"/>
    <path d="M106 118V288M184 118V288M28 202H260" fill="none" stroke="${C.inkMuted}" stroke-width="3" opacity="0.45"/>
    <path d="M54 264C88 234 96 204 132 204S176 246 214 222" fill="none" stroke="${C.matcha700}" stroke-width="5" stroke-dasharray="2 14" stroke-linecap="round"/>
    <path d="M206 176L234 204M234 176L206 204" fill="none" stroke="${C.persimmon}" stroke-width="8" stroke-linecap="round"/>
    <circle cx="76" cy="160" r="10" fill="${C.matcha200}" stroke="${C.ink}" stroke-width="4"/>
  </g>
  <g transform="rotate(-18 160 208)">
    <circle cx="160" cy="208" r="56" fill="${C.matcha100}" fill-opacity="0.78" stroke="${C.ink}" stroke-width="11"/>
    <circle cx="160" cy="208" r="42" fill="none" stroke="${C.matcha200}" stroke-width="5"/>
    <path d="M196 256L236 292" fill="none" stroke="${C.ink}" stroke-width="26" stroke-linecap="round"/>
    <path d="M196 256L236 292" fill="none" stroke="${C.hojicha300}" stroke-width="13" stroke-linecap="round"/>
  </g>
  ${mascotAt(94, 66, 0.52, {
    face: faceThoughtful,
    tilt: -4,
    sproutOptions: { tilt: -10 },
    arms: "none",
    shadow: false,
    extras: `<path d="M398 338C364 328 330 310 292 280" fill="none" stroke="${C.ink}" stroke-width="34" stroke-linecap="round"/>
      <path d="M398 338C364 328 330 310 292 280" fill="none" stroke="${C.matcha300}" stroke-width="18" stroke-linecap="round"/>
      <circle cx="288" cy="276" r="19" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="8"/>`,
  })}`;
}

function sceneLost404() {
  // Matchi ngồi giữa các tờ báo xếp lộn, cầm bản đồ nhỏ, chén trà bên cạnh.
  return `${groundShadow(240, 328, 220, 16)}
  ${newspaper({ x: 28, y: 66, w: 126, h: 156, rotate: -13, headline: false })}
  ${newspaper({ x: 330, y: 44, w: 122, h: 150, rotate: 11, headline: false })}
  ${newspaper({ x: 322, y: 210, w: 130, h: 118, rotate: -7, headline: true, masthead: false })}
  ${newspaper({ x: 22, y: 212, w: 122, h: 114, rotate: 8, headline: true, masthead: false })}
  <path d="M74 170C92 138 130 122 178 124" fill="none" stroke="${C.inkMuted}" stroke-width="5" stroke-dasharray="2 13" stroke-linecap="round"/>
  ${teaBowl({ x: 392, y: 274, scale: 0.56, steam: false })}
  ${mascotAt(130, 90, 0.54, {
    face: faceApologetic,
    tilt: -3,
    sproutOptions: { tilt: 14 },
    arms: "rest",
    shadow: false,
  })}
  <g transform="rotate(6 250 286)">
    <path d="M198 246L292 240 310 292 214 300Z" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M252 244L244 296" fill="none" stroke="${C.inkMuted}" stroke-width="3"/>
    <path d="M268 252C280 262 278 280 290 288" fill="none" stroke="${C.matcha700}" stroke-width="5" stroke-dasharray="2 10" stroke-linecap="round"/>
    <circle cx="272" cy="266" r="10" fill="none" stroke="${C.persimmon}" stroke-width="6"/>
  </g>`;
}

function sceneLetterNewsletter() {
  // Matchi vui vẻ hai tay ôm phong thư lớn có con dấu @ đỏ son.
  const m = mascotAt(118, 4, 0.56, {
    face: faceHappy,
    tilt: 2,
    sproutOptions: { tilt: 8 },
    arms: "none",
    shadow: false,
  });
  const hug = (d) =>
    `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="34" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="${C.matcha300}" stroke-width="18" stroke-linecap="round"/>`;
  return `${groundShadow(240, 334, 196, 14)}
  ${m}
  <g transform="rotate(-3 240 278)">
    <rect x="118" y="210" width="244" height="132" rx="5" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="9"/>
    <path d="M118 212L240 288 362 212" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linejoin="round"/>
    <path d="M118 340L204 266M362 340L276 266" fill="none" stroke="${C.inkMuted}" stroke-width="4" stroke-linecap="round" opacity="0.5"/>
    <circle cx="240" cy="294" r="34" fill="${C.persimmon}" stroke="${C.ink}" stroke-width="7"/>
    <g transform="translate(240 294) scale(0.52) translate(-256.1 -404.4)">
      <path d="${AT_GLYPH}" fill="${C.paperRaised}"/>
    </g>
  </g>
  ${hug("M188 204C154 220 132 258 144 298 148 314 158 324 174 330")}
  ${hug("M332 204C366 220 388 258 376 298 372 314 362 324 346 330")}
  <path d="M54 152C42 134 54 118 42 100" fill="none" stroke="${C.inkMuted}" stroke-width="5" stroke-linecap="round"/>
  <path d="M426 138C438 120 426 104 438 86" fill="none" stroke="${C.inkMuted}" stroke-width="5" stroke-linecap="round"/>`;
}

function sceneSpilledTea500() {
  // Matchi áy náy bên chén trà đổ, tay cầm khăn giấy.
  return `${groundShadow(248, 330, 210, 14)}
  <path d="M282 286C330 258 400 272 438 292 456 308 426 328 376 330 322 332 284 322 272 308 266 300 270 292 282 286Z" fill="${C.matcha300}" stroke="${C.inkMuted}" stroke-width="4"/>
  <g transform="translate(366 236) rotate(78)">
    ${teaBowl({ x: 0, y: 0, scale: 0.82, steam: false, saucer: false })}
  </g>
  <ellipse cx="374" cy="288" rx="50" ry="10" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="7"/>
  <path d="M300 286C322 296 348 300 378 296" fill="none" stroke="${C.matcha200}" stroke-width="6" stroke-linecap="round"/>
  ${mascotAt(72, 66, 0.58, {
    face: faceApologetic,
    tilt: -4,
    sproutOptions: { tilt: 18 },
    arms: "none",
    shadow: false,
    extras: `<path d="M112 326C80 338 64 366 74 398" fill="none" stroke="${C.ink}" stroke-width="34" stroke-linecap="round"/>
      <path d="M112 326C80 338 64 366 74 398" fill="none" stroke="${C.matcha300}" stroke-width="18" stroke-linecap="round"/>
      <path d="M392 350C430 350 452 368 450 398" fill="none" stroke="${C.ink}" stroke-width="34" stroke-linecap="round"/>
      <path d="M392 350C430 350 452 368 450 398" fill="none" stroke="${C.matcha300}" stroke-width="18" stroke-linecap="round"/>
      <g transform="rotate(-12 452 402)">
        <path d="M424 382L474 374 488 418 438 430Z" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="7" stroke-linejoin="round"/>
        <path d="M438 396L470 390M444 412L478 406" fill="none" stroke="${C.matcha200}" stroke-width="5" stroke-linecap="round"/>
      </g>`,
  })}
  <path d="M414 170C426 152 414 136 426 118" fill="none" stroke="${C.inkMuted}" stroke-width="5" stroke-linecap="round"/>
  <path d="M438 158C448 142 438 128 448 112" fill="none" stroke="${C.inkMuted}" stroke-width="5" stroke-linecap="round"/>`;
}

function sceneSleepFooter() {
  // Matchi ngủ trên chồng báo gấp, mầm trà rũ, chén trà cạnh bên.
  const stack = `
    <g>
      <rect x="240" y="266" width="188" height="32" rx="5" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="6"/>
      <rect x="226" y="236" width="196" height="34" rx="5" fill="${C.paper}" stroke="${C.ink}" stroke-width="6"/>
      <rect x="246" y="204" width="172" height="34" rx="5" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="6"/>
      <path d="M266 218H392M284 252H396M260 284H386" fill="none" stroke="${C.inkMuted}" stroke-width="4" stroke-linecap="round"/>
      <path d="M410 238L426 302" fill="none" stroke="${C.inkMuted}" stroke-width="3"/>
    </g>`;
  return `${groundShadow(244, 330, 212, 14)}
  ${teaBowl({ x: 86, y: 240, scale: 0.7, steam: true })}
  ${stack}
  <g transform="rotate(-13 300 186)">
    ${mascotAt(166, 38, 0.5, {
      face: faceSleepy,
      tilt: 3,
      sproutOptions: { tilt: 28, stretch: 0.84 },
      arms: "rest",
      shadow: false,
    })}
  </g>
  <g fill="none" stroke="${C.matcha700}" stroke-width="5" stroke-linecap="round">
    <path d="M112 112Q124 98 112 84 124 70 112 56" opacity="0.6"/>
    <path d="M138 92Q148 80 138 68 148 56 138 44" opacity="0.4"/>
  </g>`;
}

const SCENES = [
  {
    id: "hero-peek",
    title: "Matchi nhìn qua mép tờ báo lớn, bên cạnh chén trà bốc hơi",
    src: "matchi-scene-hero-peek.svg",
    build: sceneHeroPeek,
  },
  {
    id: "search-empty",
    title: "Matchi cầm kính lúp soi bản đồ giấy, đầu nghiêng suy tư",
    src: "matchi-scene-search-empty.svg",
    build: sceneSearchEmpty,
  },
  {
    id: "lost-404",
    title: "Matchi áy náy ngồi giữa các tờ báo xếp lộn, cầm bản đồ và chén trà",
    src: "matchi-scene-lost-404.svg",
    build: sceneLost404,
  },
  {
    id: "letter-newsletter",
    title: "Matchi vui vẻ ôm phong thư lớn có con dấu @ đỏ son",
    src: "matchi-scene-letter-newsletter.svg",
    build: sceneLetterNewsletter,
  },
  {
    id: "spilled-tea-500",
    title: "Matchi áy náy bên chén trà đổ, tay cầm khăn giấy",
    src: "matchi-scene-spilled-tea-500.svg",
    build: sceneSpilledTea500,
  },
  {
    id: "sleep-footer",
    title: "Matchi ngủ trên chồng báo gấp, mầm trà rũ, chén trà cạnh bên",
    src: "matchi-scene-sleep-footer.svg",
    build: sceneSleepFooter,
  },
];

/* -------------------------------------------------------------------------- */
/* Spots & character sheet                                                   */
/* -------------------------------------------------------------------------- */

function spotWhisk() {
  const tines = [];
  for (let index = -3; index <= 3; index += 1) {
    const spread = index * 7;
    tines.push(
      `<path d="M${48 + spread} 56C${48 + spread * 1.7} 40 ${48 + spread * 1.9} 30 ${48 + spread * 1.1} 20" fill="none" stroke="${C.paperRaised}" stroke-width="6" stroke-linecap="round"/>`,
      `<path d="M${48 + spread} 56C${48 + spread * 1.7} 40 ${48 + spread * 1.9} 30 ${48 + spread * 1.1} 20" fill="none" stroke="${C.ink}" stroke-width="2.5" stroke-linecap="round"/>`,
    );
  }
  return `${tines.join("\n    ")}
    <path d="M42 52H54L51 58 45 58Z" fill="${C.matcha700}" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="43" y="58" width="10" height="30" rx="4" fill="${C.hojicha300}" stroke="${C.ink}" stroke-width="5"/>
    <path d="M43 66H53" stroke="${C.persimmon}" stroke-width="5"/>
    <circle cx="22" cy="68" r="5" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="3"/>
    <circle cx="74" cy="76" r="4" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="3"/>
    <circle cx="68" cy="14" r="4" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="3"/>`;
}

function spotLeaf() {
  return `<path d="M48 80C48 70 48 62 52 54" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>
    <path d="M52 58C36 38 16 34 8 40 14 60 32 72 52 66Z" fill="${C.matcha700}" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round"/>
    <path d="M46 54C36 48 26 44 18 44" fill="none" stroke="${C.matcha200}" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M52 54C66 34 82 28 92 34 86 54 70 66 52 62Z" fill="${C.matcha700}" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round"/>
    <path d="M58 50C68 44 76 40 84 38" fill="none" stroke="${C.matcha200}" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M14 18Q16 28 26 30 16 32 14 42 12 32 2 30 12 28 14 18Z" fill="${C.persimmon}"/>`;
}

function spotSip() {
  return `<path d="M40 26C50 16 34 8 44 -4" fill="none" stroke="${C.inkMuted}" stroke-width="5" stroke-linecap="round"/>
    <path d="M88 24C98 14 82 6 92 -6" fill="none" stroke="${C.inkMuted}" stroke-width="5" stroke-linecap="round"/>
    ${sprout({ tilt: -6 })}
    <g transform="translate(64 42) scale(0.28) translate(-256 -142)">
      <path d="${BODY_PATH}" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="10" stroke-linejoin="round"/>
      <path d="${BODY_LIGHT}" fill="${C.matcha200}"/>
    </g>
    <ellipse cx="66" cy="112" rx="52" ry="10" fill="${C.paper}" stroke="${C.ink}" stroke-width="5"/>
    <path d="M18 68H110C110 100 92 112 64 112 36 112 18 100 18 68Z" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="7" stroke-linejoin="round"/>
    <ellipse cx="64" cy="68" rx="46" ry="12" fill="${C.matcha300}" stroke="${C.ink}" stroke-width="7"/>
    <path d="M34 72C46 80 82 80 94 72" fill="none" stroke="${C.matcha200}" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="48" cy="54" rx="6" ry="8" fill="${C.ink}"/>
    <ellipse cx="80" cy="54" rx="6" ry="8" fill="${C.ink}"/>
    <circle cx="46" cy="51" r="2" fill="${C.paper}"/>
    <circle cx="78" cy="51" r="2" fill="${C.paper}"/>
    <path d="M58 62Q64 67 70 62" fill="none" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/>`;
}

function characterSheet() {
  const chips = [
    C.matcha300,
    C.matcha200,
    C.matcha500,
    C.matcha700,
    C.ink,
    C.paperRaised,
    C.kinako200,
    C.persimmon,
  ];
  const chipSvg = chips
    .map((color, index) => {
      const col = index % 4;
      const row = Math.floor(index / 4);
      const x = 548 + col * 88;
      const y = 100 + row * 88;
      return `<rect x="${x}" y="${y}" width="68" height="68" rx="12" fill="${color}" stroke="${C.ink}" stroke-width="4"/>`;
    })
    .join("\n    ");
  return `<rect x="16" y="16" width="928" height="568" rx="18" fill="${C.paper}" stroke="${C.matcha700}" stroke-width="4"/>
    <rect x="28" y="28" width="904" height="544" rx="12" fill="none" stroke="${C.persimmon}" stroke-width="2.5"/>
    <line x1="500" y1="82" x2="500" y2="524" stroke="${C.inkMuted}" stroke-width="2.5" stroke-dasharray="4 9"/>
    <g transform="translate(58 34) scale(0.82)">
      ${renderMatchi({ face: faceCurious, tilt: -2, sproutOptions: { tilt: -4 }, arms: "rest" })}
    </g>
    <g fill="none" stroke="${C.inkMuted}" stroke-width="3" stroke-linecap="round">
      <path d="M150 82H356M150 82V72M356 82V72"/>
      <path d="M462 150V450M462 150H472M462 450H472"/>
      <path d="M214 108V116M256 96V116"/>
    </g>
    <circle cx="256" cy="142" r="9" fill="${C.ink}"/>
    <line x1="86" y1="300" x2="426" y2="300" stroke="${C.matcha200}" stroke-width="3" stroke-dasharray="5 8"/>
    ${chipSvg}
    <g fill="none" stroke-linecap="round">
      <path d="M548 322H820" stroke="${C.ink}" stroke-width="10"/>
      <path d="M548 358H820" stroke="${C.ink}" stroke-width="7"/>
      <path d="M548 394H820" stroke="${C.ink}" stroke-width="4"/>
      <path d="M548 430H820" stroke="${C.inkMuted}" stroke-width="3"/>
    </g>
    <g>
      <path d="M580 506C566 486 546 482 534 488 542 508 562 520 580 514Z" fill="${C.matcha700}" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M580 506C594 486 614 482 626 488 618 508 598 520 580 514Z" fill="${C.matcha700}" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M580 508V534" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>
      <circle cx="690" cy="512" r="24" fill="${C.paperRaised}" stroke="${C.ink}" stroke-width="5"/>
      <g transform="translate(690 512) scale(0.34) translate(-256.1 -404.4)">
        <path d="${AT_GLYPH}" fill="${C.persimmon}"/>
      </g>
      <path d="M770 500Q778 520 798 528 778 536 770 556 762 536 742 528 762 520 770 500Z" fill="${C.persimmon}"/>
    </g>`;
}

const SPOTS = [
  {
    id: "whisk",
    title: "Matchi spot whisk — cây đánh trà tre cho trạng thái đang tải",
    src: "matchi-spot-whisk.svg",
    width: 96,
    height: 96,
    build: spotWhisk,
  },
  {
    id: "leaf",
    title: "Matchi spot leaf — hai lá trà non cho trạng thái thành công",
    src: "matchi-spot-leaf.svg",
    width: 96,
    height: 96,
    build: spotLeaf,
  },
  {
    id: "sip",
    title: "Matchi spot sip — Matchi nhấp trà, tới lui chờ tải thêm",
    src: "matchi-spot-sip.svg",
    width: 128,
    height: 128,
    build: spotSip,
  },
];

function save(name, content) {
  writeFileSync(path.join(outDir, name), content, "utf8");
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  console.log("mascot:build — ghi SVG gốc…");

  save(
    "matchi-character-sheet.svg",
    svgDocument({
      width: 960,
      height: 600,
      title: "Tờ đặc tả Matchi — pose gốc, bảng màu, độ đậm nét và tỷ lệ",
      children: characterSheet(),
    }),
  );

  for (const expression of EXPRESSIONS) {
    save(
      expression.src,
      svgDocument({
        width: 512,
        height: 560,
        title: expression.title,
        children: expression.build(),
      }),
    );
  }

  for (const scene of SCENES) {
    save(
      scene.src,
      svgDocument({
        width: SCENE_W,
        height: SCENE_H,
        title: scene.title,
        children: scene.build(),
      }),
    );
  }

  for (const spot of SPOTS) {
    save(
      spot.src,
      svgDocument({
        width: spot.width,
        height: spot.height,
        title: spot.title,
        children: spot.build(),
      }),
    );
  }

  save(
    "matchi-face.svg",
    svgDocument({
      width: 256,
      height: 256,
      title: "Mặt Matchi — biểu cảm tò mò mặc định",
      children: `<g transform="translate(0 4) scale(0.5)">${faceOnly()}</g>`,
    }),
  );

  console.log("mascot:build — xuất PNG face 512/1024…");
  const faceSvg = readFileSync(path.join(outDir, "matchi-face.svg"));
  for (const size of [512, 1024]) {
    const file = path.join(outDir, `matchi-face-${size}.png`);
    await sharp(faceSvg, { density: 384 })
      .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ compressionLevel: 9 })
      .toFile(file);
    console.log(`  PNG matchi-face-${size}.png`);
  }
  console.log("mascot:build — xong.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
