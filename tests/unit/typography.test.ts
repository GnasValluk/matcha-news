import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  TYPE_SPECIMENS,
  VIETNAMESE_ALPHABET_LOWERCASE,
  VIETNAMESE_ALPHABET_UPPERCASE,
  VIETNAMESE_DIACRITICS,
  VIETNAMESE_TONES_LOWERCASE,
  VIETNAMESE_TONES_UPPERCASE,
} from "@/lib/design-tokens";
import { parseTokenCss } from "@/lib/token-contrast";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");

const tokensCss = read("src", "styles", "tokens.css");
const baseCss = read("src", "styles", "base.css");
const globalsCss = read("src", "app", "globals.css");
const layoutSource = read("src", "app", "layout.tsx");
const labSource = read("src", "app", "lab", "page.tsx");
const tokens = parseTokenCss(tokensCss).light;

const normalize = (value: string): string => value.replace(/\s+/g, " ").trim();

interface RoleExpectation {
  leading: string;
  tracking: string;
  weight: string;
  fluid: boolean;
}

const ROLES: Readonly<Record<string, RoleExpectation>> = {
  "display-xl": { leading: "1.05", tracking: "-0.03em", weight: "600", fluid: true },
  "display-lg": { leading: "1.05", tracking: "-0.025em", weight: "600", fluid: true },
  h1: { leading: "1.1", tracking: "-0.02em", weight: "600", fluid: true },
  h2: { leading: "1.18", tracking: "-0.015em", weight: "600", fluid: true },
  h3: { leading: "1.28", tracking: "-0.01em", weight: "600", fluid: true },
  h4: { leading: "1.4", tracking: "0em", weight: "600", fluid: false },
  dek: { leading: "1.5", tracking: "0em", weight: "400", fluid: true },
  "body-lg": { leading: "1.72", tracking: "0em", weight: "400", fluid: true },
  body: { leading: "1.65", tracking: "0em", weight: "400", fluid: true },
  ui: { leading: "1.5", tracking: "0em", weight: "400", fluid: true },
  label: { leading: "1.2", tracking: "0.08em", weight: "600", fluid: false },
  caption: { leading: "1.45", tracking: "0em", weight: "400", fluid: false },
  quote: { leading: "1.25", tracking: "-0.015em", weight: "500", fluid: true },
};

const ROLE_NAMES = Object.keys(ROLES);

function parseClampBounds(value: string): { min: number; max: number } {
  const match = /^clamp\(([^,]+),\s*([^,]+),\s*([^)]+)\)$/.exec(value);
  if (!match) throw new Error(`Not a clamp() value: ${value}`);
  const toRem = (part: string): number => {
    const numeric = /^([0-9.]+)rem$/.exec(part.trim());
    if (!numeric) throw new Error(`Expected rem bound: ${part}`);
    return Number(numeric[1]);
  };
  return { min: toRem(match[1] ?? ""), max: toRem(match[3] ?? "") };
}

describe("typography tokens (P1-02)", () => {
  it("defines every scale role with fluid clamps where appropriate", () => {
    for (const role of ROLE_NAMES) {
      const expected = ROLES[role];
      if (!expected) throw new Error(`Missing expectation for ${role}`);
      const value = tokens[`--type-${role}`];
      expect(value, role).toBeDefined();

      if (expected.fluid) {
        expect(value, role).toMatch(/^clamp\(/);
        expect(value, role).toContain("vw");
        const bounds = parseClampBounds(value ?? "");
        expect(bounds.min, role).toBeGreaterThanOrEqual(0.75);
        expect(bounds.max, role).toBeGreaterThan(bounds.min);
      } else {
        expect(value, role).toMatch(/^[0-9.]+rem$/);
      }
    }
  });

  it("keeps Vietnamese-safe leading, tracking and weight for every role", () => {
    for (const role of ROLE_NAMES) {
      const expected = ROLES[role];
      if (!expected) throw new Error(`Missing expectation for ${role}`);
      expect(tokens[`--leading-${role}`], `--leading-${role}`).toBe(expected.leading);
      expect(tokens[`--tracking-${role}`], `--tracking-${role}`).toBe(expected.tracking);
      expect(tokens[`--weight-${role}`], `--weight-${role}`).toBe(expected.weight);
      expect(Number(tokens[`--leading-${role}`]), role).toBeGreaterThanOrEqual(1.05);
    }
  });

  it("maps every role in Tailwind theme to tokens instead of literal values", () => {
    for (const role of ROLE_NAMES) {
      expect(globalsCss, role).toContain(`--text-${role}: var(--type-${role});`);
      expect(globalsCss, role).toContain(`--text-${role}--line-height: var(--leading-${role});`);
      expect(globalsCss, role).toContain(
        `--text-${role}--letter-spacing: var(--tracking-${role});`,
      );
      expect(globalsCss, role).toContain(`--text-${role}--font-weight: var(--weight-${role});`);
    }
  });

  it("declares three font stacks with generic fallbacks", () => {
    const display = normalize(tokens["--font-stack-display"] ?? "");
    const body = normalize(tokens["--font-stack-body"] ?? "");
    const ui = normalize(tokens["--font-stack-ui"] ?? "");

    expect(display).toContain("var(--font-display)");
    expect(display).toMatch(/Georgia/);
    expect(display).toMatch(/serif$/);
    expect(body).toContain("var(--font-body)");
    expect(body).toMatch(/Georgia/);
    expect(body).toMatch(/serif$/);
    expect(ui).toContain("var(--font-ui)");
    expect(ui).toMatch(/system-ui/);
    expect(ui).toMatch(/sans-serif$/);

    expect(globalsCss).toContain("--font-heading: var(--font-stack-display);");
    expect(globalsCss).toContain("--font-prose: var(--font-stack-body);");
    expect(globalsCss).toContain("--font-sans: var(--font-stack-ui);");
    expect(baseCss).toContain("font-family: var(--font-stack-ui);");
    expect(baseCss).toContain("font-family: var(--font-stack-display);");
  });

  it("loads exactly the three approved Google fonts with swap and metric fallback", () => {
    const importMatch = /import\s*\{([^}]+)\}\s*from\s*"next\/font\/google"/.exec(layoutSource);
    expect(importMatch).not.toBeNull();
    const imported = (importMatch?.[1] ?? "")
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean)
      .sort();
    expect(imported).toEqual(["Be_Vietnam_Pro", "Fraunces", "Newsreader"]);
    expect(layoutSource.match(/next\/font\/google/g)).toHaveLength(1);

    const configs = new Map<string, string>();
    for (const match of layoutSource.matchAll(
      /const \w+ = (Fraunces|Newsreader|Be_Vietnam_Pro)\(\{([\s\S]*?)\}\);/g,
    )) {
      configs.set(match[1] ?? "", match[2] ?? "");
    }
    expect([...configs.keys()].sort()).toEqual(["Be_Vietnam_Pro", "Fraunces", "Newsreader"]);

    for (const family of ["Fraunces", "Newsreader"]) {
      const config = configs.get(family) ?? "";
      expect(config, family).toContain('subsets: ["vietnamese", "latin"]');
      expect(config, family).toContain('display: "swap"');
      expect(config, family).toContain("adjustFontFallback: true");
      expect(config, family).toContain("preload: true");
    }
    expect(configs.get("Fraunces")).toContain('variable: "--font-display"');
    expect(configs.get("Newsreader")).toContain('variable: "--font-body"');

    const uiConfig = configs.get("Be_Vietnam_Pro") ?? "";
    expect(uiConfig).toContain('subsets: ["vietnamese", "latin"]');
    expect(uiConfig).toContain('display: "swap"');
    expect(uiConfig).toContain("adjustFontFallback: true");
    expect(uiConfig).toContain("preload: false");
    expect(uiConfig).toContain('variable: "--font-ui"');
    expect(uiConfig).toContain('"400"');
    expect(uiConfig).toContain('"500"');
    expect(uiConfig).toContain('"600"');
    // Chỉ 3 weight thực dùng (regular/medium/semibold); bỏ 700 để giảm font tải về.
    expect(uiConfig).not.toContain('"700"');
    expect(uiConfig).not.toContain("preload: true");
  });
});

describe("Vietnamese glyph coverage (P1-02)", () => {
  const ALPHABET_UPPER = [..."AĂÂBCDĐEÊGHIKLMNOÔƠPQRSTUƯVXY"];
  const ALPHABET_LOWER = [..."aăâbcdđeêghiklmnoôơpqrstuưvxy"];
  const TONED_BASES = [..."AĂÂEÊIOÔƠUƯY"];
  const COMBINING_TONES = ["\u0301", "\u0300", "\u0309", "\u0303", "\u0323"];

  it("includes the full uppercase and lowercase Vietnamese alphabet with Đ/đ", () => {
    expect(VIETNAMESE_ALPHABET_UPPERCASE.split(" ").sort()).toEqual(ALPHABET_UPPER.sort());
    expect(VIETNAMESE_ALPHABET_LOWERCASE.split(" ").sort()).toEqual(ALPHABET_LOWER.sort());
    expect(VIETNAMESE_ALPHABET_UPPERCASE).toContain("Đ");
    expect(VIETNAMESE_ALPHABET_LOWERCASE).toContain("đ");
  });

  it("covers all 60 uppercase and 60 lowercase toned vowels", () => {
    const expectedUpper = TONED_BASES.flatMap((base) =>
      COMBINING_TONES.map((tone) => (base + tone).normalize("NFC")),
    );
    expect(expectedUpper).toHaveLength(60);
    expect(new Set(expectedUpper).size).toBe(60);
    for (const char of expectedUpper) {
      expect(char.length, `${char} should be precomposed`).toBe(1);
    }

    const expectedLower = expectedUpper.map((char) => char.toLowerCase());
    expect(VIETNAMESE_TONES_UPPERCASE.split(" ").sort()).toEqual([...expectedUpper].sort());
    expect(VIETNAMESE_TONES_LOWERCASE.split(" ").sort()).toEqual([...expectedLower].sort());
    expect(VIETNAMESE_DIACRITICS).toContain(VIETNAMESE_TONES_UPPERCASE);
    expect(VIETNAMESE_DIACRITICS).toContain(VIETNAMESE_TONES_LOWERCASE);
  });

  it("renders the Vietnamese proof in the lab page with all three font roles", () => {
    for (const name of [
      "VIETNAMESE_ALPHABET_UPPERCASE",
      "VIETNAMESE_ALPHABET_LOWERCASE",
      "VIETNAMESE_TONES_UPPERCASE",
      "VIETNAMESE_TONES_LOWERCASE",
    ]) {
      expect(labSource).toContain(name);
    }
    expect(labSource).toContain("Kiểm tra dấu tiếng Việt");
    expect(labSource).toContain("font-heading text-h3");
    expect(labSource).toContain("font-prose text-body");
    expect(labSource).toContain("font-sans text-ui");
  });
});

describe("type specimens", () => {
  it("covers every scale role in order and uses the documented font family", () => {
    expect(TYPE_SPECIMENS.map((specimen) => specimen.token)).toEqual(ROLE_NAMES);

    const expectedFamily: Readonly<Record<string, string>> = {
      "display-xl": "font-heading",
      "display-lg": "font-heading",
      h1: "font-heading",
      h2: "font-heading",
      h3: "font-heading",
      h4: "font-sans",
      dek: "font-prose",
      "body-lg": "font-prose",
      body: "font-prose",
      ui: "font-sans",
      label: "font-sans",
      caption: "font-sans",
      quote: "font-heading",
    };

    for (const specimen of TYPE_SPECIMENS) {
      const family = expectedFamily[specimen.token];
      if (!family) throw new Error(`Missing font family expectation for ${specimen.token}`);
      expect(specimen.className, specimen.token).toContain(`text-${specimen.token}`);
      expect(specimen.className, specimen.token).toContain(family);
      expect(specimen.sample, specimen.token).toMatch(/[\u00C0-\u1EF9]/);
    }
  });
});
