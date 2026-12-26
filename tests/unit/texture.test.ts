import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseTokenCss } from "@/lib/token-contrast";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");

const tokensCss = read("src", "styles", "tokens.css");
const textureCss = read("src", "styles", "texture.css");
const globalsCss = read("src", "app", "globals.css");
const labSource = read("src", "app", "lab", "page.tsx");

const tokens = parseTokenCss(tokensCss);

const DATA_URI_PATTERN = /url\(\s*(["'])(data:image\/svg\+xml,[\s\S]*?)\1\s*\)/g;

function extractSvgDataUris(css: string): string[] {
  return [...css.matchAll(DATA_URI_PATTERN)].map((match) => match[2] ?? "");
}

function decodeSvg(uri: string): string {
  return decodeURIComponent(uri.slice("data:image/svg+xml,".length));
}

function ruleBody(css: string, selectorPattern: string): string {
  const match = new RegExp(`${selectorPattern}\\s*\\{([^}]*)\\}`).exec(css);
  if (!match) throw new Error(`Missing rule: ${selectorPattern}`);
  return match[1] ?? "";
}

function numberToken(map: Readonly<Record<string, string>>, name: string): number {
  const raw = map[name];
  if (raw === undefined) throw new Error(`Missing token ${name}`);
  const value = Number(raw);
  if (Number.isNaN(value)) throw new Error(`Token ${name} is not numeric: ${raw}`);
  return value;
}

describe("paper texture assets (P1-03)", () => {
  const dataUris = extractSvgDataUris(textureCss);

  it("inlines at least the grain, ink mask and torn-edge SVGs as tiny data URIs", () => {
    expect(dataUris.length).toBeGreaterThanOrEqual(3);
    const cssWithoutDataUris = textureCss.replace(DATA_URI_PATTERN, '"inline-svg"');
    expect(cssWithoutDataUris.match(/url\(/g) ?? []).toHaveLength(0);

    for (const uri of dataUris) {
      expect(uri.startsWith("data:image/svg+xml,")).toBe(true);
      expect(Buffer.byteLength(uri, "utf8"), "data URI ≤ 2KB").toBeLessThanOrEqual(2048);
      const svg = decodeSvg(uri);
      expect(svg.length).toBeLessThanOrEqual(2048);
      expect(svg).toMatch(/^<svg[\s>]/);
      expect(svg.trim().endsWith("</svg>")).toBe(true);
      expect(svg).not.toMatch(/<script/i);
      expect(svg).not.toMatch(/<image/i);
      expect(svg).not.toMatch(/<foreignObject/i);
      expect(svg).not.toMatch(/\son\w+\s*=/i);
      expect(svg).not.toMatch(/href\s*=/i);

      const withoutSvgNamespace = svg.replace(/xmlns='http:\/\/www\.w3\.org\/2000\/svg'/g, "");
      expect(withoutSvgNamespace).not.toMatch(/https?:\/\//i);
    }
  });

  it("uses feTurbulence for the grain and exposes all three assets as tokens", () => {
    const grainUri = dataUris.find((uri) => decodeSvg(uri).includes("baseFrequency='.9'"));
    expect(grainUri).toBeDefined();
    const grainSvg = decodeSvg(grainUri ?? "");
    expect(grainSvg).toContain("feTurbulence");
    expect(grainSvg).toContain("fractalNoise");
    expect(grainSvg).toContain("stitchTiles='stitch'");

    expect(textureCss).toContain("--texture-grain-image: url(");
    expect(textureCss).toContain("--texture-ink-mask: url(");
    expect(textureCss).toContain("--texture-torn-mask: url(");
  });

  it("has no raster, remote, hex or hard-coded rgb colors in texture.css", () => {
    expect(textureCss).not.toMatch(/data:image\/(?:png|jpe?g|webp|gif)/i);
    expect(textureCss).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(textureCss).not.toMatch(/\brgba?\(/i);
    expect(textureCss).not.toMatch(/\bhsla?\(/i);
    const fontFamilies = [...textureCss.matchAll(/font-family:\s*([^;]+);/g)].map((match) =>
      (match[1] ?? "").trim(),
    );
    expect(fontFamilies.length).toBeGreaterThan(0);
    for (const value of fontFamilies) {
      expect(value).toBe("var(--font-stack-ui)");
    }
    expect(textureCss).not.toMatch(/Fraunces|Newsreader|Be Vietnam Pro/);
    expect(globalsCss).toContain('@import "../styles/texture.css";');
  });

  it("covers the page with a fixed, non-interactive grain overlay under token opacity", () => {
    const overlay = ruleBody(textureCss, "body::before");
    expect(overlay).toContain("position: fixed");
    expect(overlay).toContain("inset: 0");
    expect(overlay).toContain("z-index: var(--z-grain)");
    expect(overlay).toContain("pointer-events: none");
    expect(overlay).toContain("background-image: var(--texture-grain-image)");
    expect(overlay).toContain("opacity: var(--texture-grain-opacity)");
    expect(textureCss).toMatch(/@media print[\s\S]*body::before[\s\S]*display: none/);
    expect(tokensCss).toContain("--z-grain: 10;");
    expect(tokensCss).toContain("--z-dialog: 50;");
    expect(numberToken(tokens.light, "--z-grain")).toBeLessThan(numberToken(tokens.light, "--z-dialog"));
    expect(numberToken(tokens.light, "--z-grain")).toBeLessThan(numberToken(tokens.light, "--z-toast"));
    expect(decodeSvg(dataUris.find((uri) => decodeSvg(uri).includes("baseFrequency='.9'")) ?? "")).toContain(
      "numOctaves='1'",
    );
  });
});

describe("texture opacity across themes (P1-03)", () => {
  const light = tokens.light;
  const dark = tokens.dark;

  it("keeps grain at 3–4% in light and 4–5% in dark", () => {
    const lightGrain = numberToken(light, "--texture-grain-opacity");
    const darkGrain = numberToken(dark, "--texture-grain-opacity");
    expect(lightGrain).toBeGreaterThanOrEqual(0.03);
    expect(lightGrain).toBeLessThanOrEqual(0.04);
    expect(darkGrain).toBeGreaterThanOrEqual(0.04);
    expect(darkGrain).toBeLessThanOrEqual(0.05);
  });

  it("quiets decorative materials in dark mode", () => {
    const lightDecor = numberToken(light, "--texture-decor-opacity");
    const darkDecor = numberToken(dark, "--texture-decor-opacity");
    expect(lightDecor).toBe(1);
    expect(darkDecor).toBeLessThan(lightDecor);
    expect(darkDecor).toBeGreaterThanOrEqual(0.75);
    expect(darkDecor).toBeLessThanOrEqual(0.9);
  });
});

describe("washi tape (P1-03)", () => {
  const tape = ruleBody(textureCss, "\\.washi-tape");

  it("stays within the documented size, rotation and opacity limits", () => {
    expect(tape).toContain("--tape-width: 6.5rem;");
    expect(tape).toContain("--tape-height: 1.5rem;");
    expect(tape).toContain("--tape-rotate: -2deg;");
    expect(tape).toContain("--tape-opacity: 0.68;");
    expect(tape).toContain("opacity: calc(var(--tape-opacity) * var(--texture-decor-opacity))");
    expect(tape).toContain("clip-path: polygon(");
    expect(tape).toContain("pointer-events: none");

    const sizes = [...textureCss.matchAll(/--tape-width:\s*([\d.]+)rem/g)].map(
      (match) => Number(match[1]) * 16,
    );
    expect(sizes.sort((a, b) => a - b)).toEqual([72, 104, 120]);
    for (const px of sizes) {
      expect(px).toBeGreaterThanOrEqual(72);
      expect(px).toBeLessThanOrEqual(120);
    }

    const heights = [...textureCss.matchAll(/--tape-height:\s*([\d.]+)rem/g)].map(
      (match) => Number(match[1]) * 16,
    );
    expect(heights.sort((a, b) => a - b)).toEqual([20, 24]);
    for (const px of heights) {
      expect(px).toBeGreaterThanOrEqual(20);
      expect(px).toBeLessThanOrEqual(28);
    }

    const rotations = [...textureCss.matchAll(/--tape-rotate:\s*(-?[\d.]+)deg/g)].map((match) =>
      Number(match[1]),
    );
    expect(rotations.sort((a, b) => a - b)).toEqual([-4, -2, 3.5]);
    for (const deg of rotations) {
      expect(Math.abs(deg)).toBeLessThanOrEqual(4);
    }

    const opacity = Number(/--tape-opacity:\s*([\d.]+)/.exec(tape)?.[1]);
    expect(opacity).toBeGreaterThanOrEqual(0.55);
    expect(opacity).toBeLessThanOrEqual(0.75);
  });

  it("offers kinako, matcha and hojicha colors from tokens", () => {
    expect(textureCss).toMatch(/\.washi-tape--kinako\s*\{[^}]*--tape-color:\s*var\(--kinako-200\)/);
    expect(textureCss).toMatch(/\.washi-tape--matcha\s*\{[^}]*--tape-color:\s*var\(--matcha-200\)/);
    expect(textureCss).toMatch(
      /\.washi-tape--hojicha\s*\{[^}]*--tape-color:\s*var\(--hojicha-300\)/,
    );
  });
});

describe("stamp & torn edge (P1-03)", () => {
  it("builds the stamp as a double-ring ink mark with noisy mask", () => {
    const stamp = ruleBody(textureCss, "\\.stamp-ink");
    expect(stamp).toContain("border: 2px solid var(--color-stamp);");
    expect(stamp).toContain("color: var(--color-stamp);");
    expect(stamp).toContain("mask-image: var(--texture-ink-mask);");
    expect(stamp).toContain("transform: rotate(var(--stamp-rotate));");
    expect(stamp).toContain("text-transform: uppercase;");
    expect(stamp).toContain("opacity: calc(var(--stamp-opacity) * var(--texture-decor-opacity))");

    const ring = ruleBody(textureCss, "\\.stamp-ink::before");
    expect(ring).toContain("border: 1px solid currentColor;");

    const rotations = [...textureCss.matchAll(/--stamp-rotate:\s*(-?[\d.]+)deg/g)].map((match) =>
      Number(match[1]),
    );
    expect(rotations.sort((a, b) => a - b)).toEqual([-3, 0, 2]);
  });

  it("renders the torn edge as a masked token-colored strip", () => {
    const torn = ruleBody(textureCss, "\\.torn-edge");
    expect(torn).toContain("--torn-color: var(--color-surface);");
    expect(torn).toContain("background-color: var(--torn-color);");
    expect(torn).toContain("mask-image: var(--texture-torn-mask);");
    expect(torn).toContain("mask-repeat: repeat-x;");
    expect(torn).toContain("mask-size: 120px 100%;");
    expect(torn).toContain("opacity: var(--texture-decor-opacity);");
    expect(textureCss).toMatch(/\.torn-edge--flip\s*\{[^}]*transform:\s*scaleY\(-1\)/);
  });
});

describe("materials in /lab (P1-03)", () => {
  it("shows tape, stamp and torn edge specimens with decorative hints", () => {
    expect(labSource).toContain("08 · Chất liệu");
    for (const className of [
      "washi-tape washi-tape--kinako",
      "washi-tape--matcha",
      "washi-tape--hojicha",
      "stamp-ink",
      "stamp-ink--rect",
      "torn-edge",
    ]) {
      expect(labSource).toContain(className);
    }
    expect(labSource.match(/aria-hidden="true"/g)?.length ?? 0).toBeGreaterThanOrEqual(4);
  });
});
