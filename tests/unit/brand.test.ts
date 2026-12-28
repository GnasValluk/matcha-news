import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND_ASSETS, BRAND_COLORS, BRAND_DIMENSIONS } from "@/lib/brand";
import { contrastRatio } from "@/lib/contrast";
import manifest from "@/app/manifest";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");
const brandDir = path.join(root, "public", "brand");

const tokensCss = read("src", "styles", "tokens.css");
const layoutSource = read("src", "app", "layout.tsx");
const labSource = read("src", "app", "lab", "page.tsx");
const exportScript = read("scripts", "export-brand-assets.mjs");
const packageJson = JSON.parse(read("package.json")) as {
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};

const PNG_SIGNATURE = "89504e470d0a1a0a";

function readPng(file: string): { width: number; height: number; bytes: number } {
  const buffer = readFileSync(file);
  const signature = buffer.subarray(0, 8).toString("hex");
  if (signature !== PNG_SIGNATURE) throw new Error(`${file} is not a PNG`);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), bytes: buffer.length };
}

const TOKEN_HEXES = new Set(
  [...tokensCss.matchAll(/--[a-z0-9-]+:\s*(#[0-9a-fA-F]{6})/g)].map((match) =>
    (match[1] ?? "").toLowerCase(),
  ),
);

const SVG_FILES = readdirSync(brandDir).filter((file) => file.endsWith(".svg"));

const PNG_CASES = [
  { name: "favicon-16.png", width: 16, height: 16, maxBytes: 2 * 1024 },
  { name: "favicon-32.png", width: 32, height: 32, maxBytes: 4 * 1024 },
  { name: "apple-touch-icon.png", width: 180, height: 180, maxBytes: 64 * 1024 },
  { name: "app-icon-192.png", width: 192, height: 192, maxBytes: 64 * 1024 },
  { name: "app-icon-512.png", width: 512, height: 512, maxBytes: 64 * 1024 },
  { name: "app-icon-maskable-512.png", width: 512, height: 512, maxBytes: 64 * 1024 },
  { name: "social-avatar-512.png", width: 512, height: 512, maxBytes: 64 * 1024 },
  { name: "og-logo-1200x630.png", width: 1200, height: 630, maxBytes: 300 * 1024 },
  { name: "wordmark-horizontal-light.png", width: 1328, height: 220, maxBytes: 120 * 1024 },
  { name: "wordmark-horizontal-dark.png", width: 1328, height: 220, maxBytes: 120 * 1024 },
  { name: "wordmark-vertical-light.png", width: 477, height: 360, maxBytes: 120 * 1024 },
  { name: "wordmark-vertical-dark.png", width: 477, height: 360, maxBytes: 120 * 1024 },
] as const;

describe("brand assets (P1-04)", () => {
  it("ships every asset declared in BRAND_ASSETS", () => {
    for (const [key, url] of Object.entries(BRAND_ASSETS)) {
      expect(url.startsWith("/brand/"), key).toBe(true);
      const file = path.join(brandDir, path.basename(url));
      expect(existsSync(file), `${key} → ${url}`).toBe(true);
      expect(readFileSync(file).length, key).toBeGreaterThan(0);
    }
  });

  it("exports PNGs at the required sizes and within byte budgets", () => {
    for (const asset of PNG_CASES) {
      const info = readPng(path.join(brandDir, asset.name));
      expect(info.width, asset.name).toBe(asset.width);
      expect(info.height, asset.name).toBe(asset.height);
      expect(info.bytes, asset.name).toBeLessThanOrEqual(asset.maxBytes);
    }
  });

  it("keeps every SVG self-contained, labelled and free of active content", () => {
    expect(SVG_FILES.length).toBeGreaterThanOrEqual(8);
    for (const name of SVG_FILES) {
      const svg = read("public", "brand", name);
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

      expect(svg, name).not.toMatch(/<script/i);
      expect(svg, name).not.toMatch(/<image/i);
      expect(svg, name).not.toMatch(/<foreignObject/i);
      expect(svg, name).not.toMatch(/\son\w+\s*=/i);
      expect(svg, name).not.toMatch(/href\s*=/i);
      expect(svg, name).not.toMatch(/<text/i);
      expect(svg, name).not.toMatch(/font-family/i);
      expect(svg, name).not.toMatch(/url\(/i);
    }
  });

  it("draws SVG colours only from token primitives", () => {
    for (const name of SVG_FILES) {
      const svg = read("public", "brand", name);
      const colours = [...svg.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((match) =>
        match[0].toLowerCase(),
      );
      expect(colours.length, name).toBeGreaterThan(0);
      for (const colour of colours) {
        expect(TOKEN_HEXES.has(colour), `${name} uses ${colour}`).toBe(true);
      }
    }
    for (const [role, hex] of Object.entries(BRAND_COLORS)) {
      expect(TOKEN_HEXES.has(hex.toLowerCase()), role).toBe(true);
    }
  });

  it("provides light and dark wordmarks with the intended ink/paper tones", () => {
    const light = read("public", "brand", "wordmark-horizontal-light.svg");
    const dark = read("public", "brand", "wordmark-horizontal-dark.svg");
    const verticalLight = read("public", "brand", "wordmark-vertical-light.svg");
    const verticalDark = read("public", "brand", "wordmark-vertical-dark.svg");

    expect(BRAND_DIMENSIONS.wordmarkHorizontal).toEqual({ width: 592, height: 98 });
    expect(BRAND_DIMENSIONS.wordmarkVertical).toEqual({ width: 282, height: 213 });

    for (const lightSvg of [light, verticalLight]) {
      expect(lightSvg).toContain(BRAND_COLORS.ink);
      expect(lightSvg).toContain(BRAND_COLORS.persimmon);
      expect(lightSvg).toContain(BRAND_COLORS.matcha700);
    }
    for (const darkSvg of [dark, verticalDark]) {
      expect(darkSvg).not.toContain(BRAND_COLORS.ink);
      expect(darkSvg).not.toContain(BRAND_COLORS.persimmon);
      const fills = [...darkSvg.matchAll(/fill="(#[0-9a-fA-F]{6})"/g)].map((match) =>
        (match[1] ?? "").toUpperCase(),
      );
      expect(new Set(fills)).toEqual(new Set([BRAND_COLORS.paper]));
    }
  });

  it("keeps brand colour pairs above WCAG AA", () => {
    const lightTokens = tokensCss;
    const darkPaper = /\[data-theme="dark"\]\s*\{[\s\S]*?--paper:\s*(#[0-9a-fA-F]{6})/.exec(
      lightTokens,
    )?.[1];
    const matcha900 = /--matcha-900:\s*(#[0-9a-fA-F]{6})/.exec(lightTokens)?.[1];
    expect(darkPaper, "dark --paper token").toBeDefined();
    expect(matcha900, "matcha-900 token").toBeDefined();

    expect(contrastRatio(BRAND_COLORS.ink, BRAND_COLORS.paper)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(BRAND_COLORS.matcha700, BRAND_COLORS.paper)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(BRAND_COLORS.persimmon, BRAND_COLORS.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(BRAND_COLORS.paper, darkPaper ?? "")).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(BRAND_COLORS.paper, matcha900 ?? "")).toBeGreaterThanOrEqual(7);
  });

  it("wires icons, Open Graph and Twitter defaults in the root layout", () => {
    expect(layoutSource).toContain("BRAND_ASSETS.mark");
    expect(layoutSource).toContain("BRAND_ASSETS.favicon32");
    expect(layoutSource).toContain("BRAND_ASSETS.favicon16");
    expect(layoutSource).toContain("BRAND_ASSETS.appleTouchIcon");
    expect(layoutSource).toContain("BRAND_ASSETS.ogLogo");
    expect(layoutSource).toContain("openGraph:");
    expect(layoutSource).toContain("twitter:");
    expect(layoutSource).toContain("summary_large_image");
    expect(layoutSource).toContain("siteName: SITE_NAME");
    expect(layoutSource).toContain('locale: "vi_VN"');
  });

  it("serves a web manifest with 192, 512 and maskable app icons", () => {
    const webManifest = manifest();
    expect(webManifest.lang).toBe("vi");
    expect(webManifest.short_name).toBe("Matcha @ News");
    expect(webManifest.background_color).toBe(BRAND_COLORS.paper);
    expect(webManifest.theme_color).toBe(BRAND_COLORS.matcha700);
    const icons = webManifest.icons ?? [];
    expect(icons.map((icon) => icon.src)).toEqual([
      BRAND_ASSETS.appIcon192,
      BRAND_ASSETS.appIcon512,
      BRAND_ASSETS.appIconMaskable512,
    ]);
    expect(icons.map((icon) => icon.sizes)).toEqual(["192x192", "512x512", "512x512"]);
    expect(icons.map((icon) => icon.purpose)).toEqual(["any", "any", "maskable"]);
  });

  it("replaces the placeholder file-convention icon so only one favicon link is emitted", () => {
    expect(existsSync(path.join(root, "src", "app", "icon.svg"))).toBe(false);
  });

  it("shows the brand sheet in /lab section 09", () => {
    expect(labSource).toContain("09 · Nhận diện");
    for (const key of [
      "wordmarkHorizontalLight",
      "wordmarkHorizontalDark",
      "wordmarkVerticalLight",
      "wordmarkVerticalDark",
      "mark",
      "favicon32",
      "favicon16",
      "appIcon512",
      "appIconMaskable512",
      "socialAvatar512",
      "ogLogo",
    ] as const) {
      expect(labSource, key).toContain(`BRAND_ASSETS.${key}`);
    }
  });

  it("keeps the export pipeline reproducible and documented in package scripts", () => {
    expect(packageJson.scripts["brand:export"]).toBe("node scripts/export-brand-assets.mjs");
    // sharp chuyển sang dependencies từ P3-05 (re-encode ảnh media lúc chạy);
    // script build asset dùng chung dependency runtime đó.
    expect(packageJson.dependencies).toMatchObject({
      sharp: expect.any(String),
    });
    expect(packageJson.devDependencies).toMatchObject({
      fontkit: expect.any(String),
    });
    expect(packageJson.dependencies.sharp).toMatch(/^\d+\.\d+\.\d+$/);
    expect(packageJson.devDependencies.fontkit).toMatch(/^\^?\d+\.\d+\.\d+$/);
    for (const url of Object.values(BRAND_ASSETS)) {
      const base = path.basename(url);
      if (base.startsWith("wordmark-") && base.endsWith(".svg")) {
        expect(exportScript, base).toContain(base.replace(/-(light|dark)\.svg$/, "-${tone}.svg"));
      } else {
        expect(exportScript, base).toContain(base);
      }
    }
    expect(exportScript).toContain("app-icon-square.svg");
    expect(exportScript).toContain("app-icon-maskable-512.png");
  });
});
