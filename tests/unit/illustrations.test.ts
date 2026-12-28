import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ILLUSTRATION_ASSETS,
  ILLUSTRATION_COVERS,
  ILLUSTRATION_DIMENSIONS,
  ILLUSTRATION_LICENSE,
  ILLUSTRATION_PATTERNS,
  ILLUSTRATION_RULES,
  ILLUSTRATION_SECTION_KITS,
  ILLUSTRATION_SPOTS,
} from "@/lib/illustrations";
import { SITE_SECTIONS } from "@/lib/site";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");
const illustrationsDir = path.join(root, "public", "illustrations");

const tokensCss = read("src", "styles", "tokens.css");
const labSource = read("src", "app", "lab", "page.tsx");
const buildScript = read("scripts", "build-illustration-assets.mjs");
const packageJson = JSON.parse(read("package.json")) as {
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};

const PNG_SIGNATURE = "89504e470d0a1a0a";
const SVG_NS = 'xmlns="http://www.w3.org/2000/svg"';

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

const coverFiles = readdirSync(path.join(illustrationsDir, "covers")).sort();
const spotFiles = readdirSync(path.join(illustrationsDir, "spots")).sort();
const patternFiles = readdirSync(path.join(illustrationsDir, "patterns")).sort();

const EXPECTED_FILES: Record<string, { width: number; height: number; dir: string }> = {
  ...Object.fromEntries(
    ILLUSTRATION_COVERS.map((cover) => [
      path.basename(cover.src),
      { ...ILLUSTRATION_DIMENSIONS.cover, dir: "covers" },
    ]),
  ),
  ...Object.fromEntries(
    ILLUSTRATION_SPOTS.map((spot) => [
      path.basename(spot.src),
      { ...ILLUSTRATION_DIMENSIONS.spot, dir: "spots" },
    ]),
  ),
  ...Object.fromEntries(
    ILLUSTRATION_PATTERNS.map((pattern) => [
      path.basename(pattern.src),
      { ...ILLUSTRATION_DIMENSIONS.pattern, dir: "patterns" },
    ]),
  ),
};

const ALL_SVGS = [
  ...ILLUSTRATION_COVERS.map((cover) => cover.src),
  ...ILLUSTRATION_SPOTS.map((spot) => spot.src),
  ...ILLUSTRATION_PATTERNS.map((pattern) => pattern.src),
];

describe("Illustration kit 5 trụ cột (P1-08)", () => {
  it("ships 5 covers with OG PNGs, 5 spots and 5 patterns matching the manifest", () => {
    expect(ILLUSTRATION_COVERS).toHaveLength(5);
    expect(ILLUSTRATION_SPOTS).toHaveLength(5);
    expect(ILLUSTRATION_PATTERNS).toHaveLength(5);
    expect(new Set(ILLUSTRATION_COVERS.map((cover) => cover.id)).size).toBe(5);
    expect(new Set(ILLUSTRATION_SPOTS.map((spot) => spot.slug)).size).toBe(5);
    expect(new Set(ILLUSTRATION_PATTERNS.map((pattern) => pattern.slug)).size).toBe(5);

    for (const [key, url] of Object.entries(ILLUSTRATION_ASSETS)) {
      expect(url.startsWith("/illustrations/"), key).toBe(true);
      const file = path.join(root, "public", url);
      expect(existsSync(file), `${key} → ${url}`).toBe(true);
      expect(readFileSync(file).length, key).toBeGreaterThan(0);
    }

    const expectedCoverFiles = ILLUSTRATION_COVERS.flatMap((cover) => [
      path.basename(cover.src),
      path.basename(cover.ogSrc),
    ]).sort();
    expect(coverFiles).toEqual(expectedCoverFiles);
    expect(coverFiles).toHaveLength(10);
    expect(spotFiles).toEqual(ILLUSTRATION_SPOTS.map((spot) => path.basename(spot.src)).sort());
    expect(patternFiles).toEqual(
      ILLUSTRATION_PATTERNS.map((pattern) => path.basename(pattern.src)).sort(),
    );
  });

  it("exports every static OG fallback at 1200×630 within the 300KB budget", () => {
    for (const cover of ILLUSTRATION_COVERS) {
      const og = readPng(path.join(root, "public", cover.ogSrc));
      expect(og.width, cover.id).toBe(ILLUSTRATION_DIMENSIONS.coverOg.width);
      expect(og.height, cover.id).toBe(ILLUSTRATION_DIMENSIONS.coverOg.height);
      expect(og.bytes, cover.id).toBeLessThanOrEqual(300 * 1024);
      expect(cover.ogWidth).toBe(1200);
      expect(cover.ogHeight).toBe(630);
    }
  });

  it("keeps every SVG sized, labelled, self-contained and free of active content", () => {
    for (const url of ALL_SVGS) {
      const svg = readFileSync(path.join(root, "public", url), "utf8");
      const base = path.basename(url);
      expect(svg.startsWith("<svg "), base).toBe(true);
      expect(svg, base).toContain(SVG_NS);
      expect(svg, base).toMatch(/<title>[^<]+<\/title>/);
      expect(svg, base).toMatch(/role="img"/);
      expect(svg, base).toMatch(/aria-label="[^"]+"/);

      const expected = EXPECTED_FILES[base];
      expect(expected, base).toBeDefined();
      const viewBox = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
      expect(viewBox, base).not.toBeNull();
      expect(Number(viewBox?.[1]), base).toBe(expected?.width);
      expect(Number(viewBox?.[2]), base).toBe(expected?.height);
      expect(/<svg[^>]*\swidth="(\d+)"/.exec(svg)?.[1], base).toBe(String(expected?.width));
      expect(/<svg[^>]*\sheight="(\d+)"/.exec(svg)?.[1], base).toBe(String(expected?.height));

      expect(svg, base).not.toMatch(/<script/i);
      expect(svg, base).not.toMatch(/<image/i);
      expect(svg, base).not.toMatch(/<foreignObject/i);
      expect(svg, base).not.toMatch(/<style/i);
      expect(svg, base).not.toMatch(/\son\w+\s*=/i);
      expect(svg, base).not.toMatch(/href\s*=/i);
      expect(svg, base).not.toMatch(/<text/i);
      expect(svg, base).not.toMatch(/font-family/i);
      expect(svg, base).not.toMatch(/data:/i);
      expect(svg.replace(SVG_NS, ""), base).not.toMatch(/https?:\/\//i);

      for (const reference of svg.matchAll(/url\(([^)]+)\)/g)) {
        expect(reference[1]?.startsWith("#"), `${base} → url(${reference[1]})`).toBe(true);
      }
    }
  });

  it("draws every illustration colour from token primitives", () => {
    for (const url of ALL_SVGS) {
      const svg = readFileSync(path.join(root, "public", url), "utf8");
      const base = path.basename(url);
      const colours = [...svg.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((match) =>
        match[0].toLowerCase(),
      );
      expect(colours.length, base).toBeGreaterThan(0);
      for (const colour of colours) {
        expect(TOKEN_HEXES.has(colour), `${base} uses ${colour}`).toBe(true);
      }
    }
  });

  it("documents alt text, usage, section kits and a self-owned original licence", () => {
    for (const cover of ILLUSTRATION_COVERS) {
      expect(cover.width).toBe(1600);
      expect(cover.height).toBe(900);
      expect(cover.alt.length, cover.id).toBeGreaterThan(20);
      expect(cover.usage.length, cover.id).toBeGreaterThan(8);
    }

    for (const item of [...ILLUSTRATION_SPOTS, ...ILLUSTRATION_PATTERNS]) {
      expect(item.alt.length, item.slug).toBeGreaterThan(15);
      expect(item.usage.length, item.slug).toBeGreaterThan(5);
      expect(item.width).toBeGreaterThan(0);
      expect(item.height).toBe(item.width);
    }

    expect(ILLUSTRATION_SECTION_KITS.map((kit) => kit.slug)).toEqual(
      SITE_SECTIONS.map((section) => section.slug),
    );
    const coverIds = new Set(ILLUSTRATION_COVERS.map((cover) => cover.id));
    for (const kit of ILLUSTRATION_SECTION_KITS) {
      expect(existsSync(path.join(root, "public", kit.spot))).toBe(true);
      expect(existsSync(path.join(root, "public", kit.pattern))).toBe(true);
      expect(coverIds.has(kit.suggestedCover)).toBe(true);
    }

    expect(ILLUSTRATION_LICENSE.holder).toBe("Matcha @ News");
    expect(ILLUSTRATION_LICENSE.thirdPartyAssets).toBe(false);
    expect(ILLUSTRATION_LICENSE.summary).toContain("tự tạo");
    expect(ILLUSTRATION_LICENSE.summary.length).toBeGreaterThan(60);

    expect(ILLUSTRATION_RULES.length).toBeGreaterThanOrEqual(5);
    for (const rule of ILLUSTRATION_RULES) {
      expect(rule.title.length).toBeGreaterThan(3);
      expect(rule.detail.length).toBeGreaterThan(15);
    }
    expect(ILLUSTRATION_RULES.map((rule) => rule.title)).toContain("Không chữ trên ảnh bìa chính");
    expect(ILLUSTRATION_RULES.map((rule) => rule.title)).toContain("Alt có nghĩa");
  });

  it("shows the kit in /lab section 13 and rebuilds from the checked-in script", () => {
    expect(labSource).toContain("13 · Minh hoạ");
    expect(labSource).toContain("IllustrationShowcase");
    expect(labSource).toContain("pnpm illustrations:build");
    expect(read("src", "app", "lab", "_components", "illustration-showcase.tsx")).toContain(
      "ILLUSTRATION_COVERS",
    );

    expect(packageJson.scripts["illustrations:build"]).toBe(
      "node scripts/build-illustration-assets.mjs",
    );
    expect(packageJson.dependencies.sharp).toMatch(/^\d+\.\d+\.\d+$/);
    expect(buildScript).toContain("sharp");
    expect(buildScript).toContain("public/brand/app-icon.svg");
    expect(buildScript).toContain("cover-${cover.id}");
    expect(buildScript).toContain("-og.png");
    expect(buildScript).toContain("spot-${spot.slug}");
    expect(buildScript).toContain("pattern-${sample.slug}");
    expect(buildScript).toContain('patternUnits="userSpaceOnUse"');
  });
});
