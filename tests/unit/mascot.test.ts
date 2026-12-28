import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  MASCOT_ASSETS,
  MASCOT_DIMENSIONS,
  MASCOT_EXPRESSIONS,
  MASCOT_RULES,
  MASCOT_SCENES,
  MASCOT_SPOTS,
} from "@/lib/mascot";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");
const mascotDir = path.join(root, "public", "mascot");

const tokensCss = read("src", "styles", "tokens.css");
const labSource = read("src", "app", "lab", "page.tsx");
const buildScript = read("scripts", "build-mascot-assets.mjs");
const packageJson = JSON.parse(read("package.json")) as {
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};

const PNG_SIGNATURE = "89504e470d0a1a0a";

function readPng(file: string): { width: number; height: number; bytes: number } {
  const buffer = readFileSync(file);
  if (buffer.subarray(0, 8).toString("hex") !== PNG_SIGNATURE) {
    throw new Error(`${file} is not a PNG`);
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), bytes: buffer.length };
}

const TOKEN_HEXES = new Set(
  [...tokensCss.matchAll(/--[a-z0-9-]+:\s*(#[0-9a-fA-F]{6})/g)].map((match) =>
    (match[1] ?? "").toLowerCase(),
  ),
);

const SVG_FILES = readdirSync(mascotDir)
  .filter((file) => file.endsWith(".svg"))
  .sort();

const DECLARED_SVGS = [
  MASCOT_ASSETS.characterSheet,
  ...MASCOT_EXPRESSIONS.map((expression) => expression.src),
  ...MASCOT_SCENES.map((scene) => scene.src),
  ...MASCOT_SPOTS.map((spot) => spot.src),
].map((url) => path.basename(url));

const EXPECTED_DIMENSIONS: Record<string, { width: number; height: number }> = {
  "matchi-character-sheet.svg": MASCOT_DIMENSIONS.characterSheet,
  ...Object.fromEntries(
    MASCOT_SPOTS.map((spot) => [
      path.basename(spot.src),
      { width: spot.width, height: spot.height },
    ]),
  ),
  ...Object.fromEntries(
    MASCOT_EXPRESSIONS.map((expression) => [
      path.basename(expression.src),
      MASCOT_DIMENSIONS.expression,
    ]),
  ),
  ...Object.fromEntries(
    MASCOT_SCENES.map((scene) => [path.basename(scene.src), MASCOT_DIMENSIONS.scene]),
  ),
};

describe("Mascot Matchi assets (P1-05)", () => {
  it("ships the character sheet, 8 expressions, 6 scenes, 4 spots and face PNGs", () => {
    expect(MASCOT_EXPRESSIONS).toHaveLength(8);
    expect(MASCOT_SCENES).toHaveLength(6);
    expect(MASCOT_SPOTS.map((spot) => spot.id)).toEqual(["whisk", "leaf", "sip", "face"]);
    expect(MASCOT_SCENES.map((scene) => scene.id)).toEqual([
      "hero-peek",
      "search-empty",
      "lost-404",
      "letter-newsletter",
      "spilled-tea-500",
      "sleep-footer",
    ]);
    expect(new Set(MASCOT_EXPRESSIONS.map((expression) => expression.id)).size).toBe(8);

    for (const [key, url] of Object.entries(MASCOT_ASSETS)) {
      expect(url.startsWith("/mascot/"), key).toBe(true);
      const file = path.join(mascotDir, path.basename(url));
      expect(existsSync(file), `${key} → ${url}`).toBe(true);
      expect(readFileSync(file).length, key).toBeGreaterThan(0);
    }

    expect([...new Set(DECLARED_SVGS)].sort()).toEqual(SVG_FILES);
    expect(SVG_FILES).toHaveLength(19);
  });

  it("exports the face PNGs at 512 and 1024 within byte budgets", () => {
    const face512 = readPng(path.join(mascotDir, "matchi-face-512.png"));
    expect(face512.width).toBe(MASCOT_DIMENSIONS.face512.width);
    expect(face512.height).toBe(MASCOT_DIMENSIONS.face512.height);
    expect(face512.bytes).toBeLessThanOrEqual(128 * 1024);

    const face1024 = readPng(path.join(mascotDir, "matchi-face-1024.png"));
    expect(face1024.width).toBe(MASCOT_DIMENSIONS.face1024.width);
    expect(face1024.height).toBe(MASCOT_DIMENSIONS.face1024.height);
    expect(face1024.bytes).toBeLessThanOrEqual(256 * 1024);
  });

  it("keeps every SVG self-contained, labelled, sized and free of active content", () => {
    for (const name of SVG_FILES) {
      const svg = read("public", "mascot", name);
      expect(svg.startsWith("<svg "), name).toBe(true);
      expect(svg, name).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(svg, name).toMatch(/<title>[^<]+<\/title>/);
      expect(svg, name).toMatch(/role="img"/);
      expect(svg, name).toMatch(/aria-label="[^"]+"/);

      const viewBox = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
      expect(viewBox, name).not.toBeNull();
      const width = /<svg[^>]*\swidth="(\d+)"/.exec(svg)?.[1];
      const height = /<svg[^>]*\sheight="(\d+)"/.exec(svg)?.[1];
      expect(width, name).toBe(viewBox?.[1]);
      expect(height, name).toBe(viewBox?.[2]);

      const expected = EXPECTED_DIMENSIONS[name];
      expect(expected, name).toBeDefined();
      expect(Number(width), name).toBe(expected?.width);
      expect(Number(height), name).toBe(expected?.height);

      expect(svg, name).not.toMatch(/<script/i);
      expect(svg, name).not.toMatch(/<image/i);
      expect(svg, name).not.toMatch(/<foreignObject/i);
      expect(svg, name).not.toMatch(/\son\w+\s*=/i);
      expect(svg, name).not.toMatch(/href\s*=/i);
      expect(svg, name).not.toMatch(/<text/i);
      expect(svg, name).not.toMatch(/font-family/i);
      expect(svg, name).not.toMatch(/url\(/i);
      expect(svg, name).not.toMatch(/data:/i);
    }
  });

  it("draws every illustration colour from token primitives", () => {
    for (const name of SVG_FILES) {
      const svg = read("public", "mascot", name);
      const colours = [...svg.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((match) =>
        match[0].toLowerCase(),
      );
      expect(colours.length, name).toBeGreaterThan(0);
      for (const colour of colours) {
        expect(TOKEN_HEXES.has(colour), `${name} uses ${colour}`).toBe(true);
      }
    }
  });

  it("keeps the usage rules and alt text aligned with the design contract", () => {
    expect(MASCOT_RULES.length).toBeGreaterThanOrEqual(5);
    for (const rule of MASCOT_RULES) {
      expect(rule.title.length).toBeGreaterThan(2);
      expect(rule.detail.length).toBeGreaterThan(10);
    }
    expect(MASCOT_RULES.map((rule) => rule.title)).toContain("Không vào thân bài");
    expect(MASCOT_RULES.map((rule) => rule.title)).toContain("Accessibility");

    for (const item of [...MASCOT_EXPRESSIONS, ...MASCOT_SCENES, ...MASCOT_SPOTS]) {
      expect(item.src.startsWith("/mascot/"), item.id).toBe(true);
      expect(item.alt.length, item.id).toBeGreaterThan(8);
      expect(item.usage.length, item.id).toBeGreaterThan(2);
    }
  });

  it("shows the full mascot sheet and rules in /lab section 10", () => {
    expect(labSource).toContain("10 · Matchi");
    expect(labSource).toContain("MASCOT_RULES");
    expect(labSource).toContain("MASCOT_EXPRESSIONS");
    expect(labSource).toContain("MASCOT_SCENES");
    expect(labSource).toContain("MASCOT_SPOTS");
    expect(labSource).toContain("MASCOT_ASSETS.characterSheet");
    expect(labSource).toContain("MASCOT_ASSETS.face");
    expect(labSource).toContain("MASCOT_ASSETS.face512");
    expect(labSource).toContain("không bao giờ trong thân bài");
  });

  it("provides a reproducible build script using the shared sharp dependency", () => {
    expect(packageJson.scripts["mascot:build"]).toBe("node scripts/build-mascot-assets.mjs");
    expect(packageJson.dependencies.sharp).toMatch(/^\d+\.\d+\.\d+$/);
    for (const url of Object.values(MASCOT_ASSETS)) {
      const base = path.basename(url);
      if (base === "matchi-face-512.png" || base === "matchi-face-1024.png") {
        expect(buildScript).toContain("matchi-face-${size}.png");
        expect(buildScript).toContain("[512, 1024]");
      } else {
        expect(buildScript, base).toContain(base);
      }
    }
    expect(buildScript).toContain("public/brand/app-icon.svg");
    expect(buildScript).toContain("AT_GLYPH");
  });
});
