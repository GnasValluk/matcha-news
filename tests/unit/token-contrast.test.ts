import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/contrast";
import { DARK_PRIMITIVES, LIGHT_PRIMITIVES } from "@/lib/design-tokens";
import {
  CONTRAST_CHECKS,
  evaluateContrast,
  evaluateThemes,
  parseTokenCss,
  resolveColor,
  type ContrastResult,
  type ThemeTokens,
} from "@/lib/token-contrast";

const css = readFileSync(path.resolve(process.cwd(), "src/styles/tokens.css"), "utf8");
const tokens = parseTokenCss(css);
const results = evaluateThemes(tokens);

function describeTheme(name: string, list: readonly ContrastResult[]) {
  describe(`token contrast — ${name}`, () => {
    for (const result of list) {
      it(`${result.foreground} on ${result.background} ≥ ${result.level} (${result.ratio}:1)`, () => {
        expect(
          result.pass,
          `${result.foregroundHex} on ${result.backgroundHex} = ${result.ratio}:1, cần ${result.required}:1`,
        ).toBe(true);
      });
    }
  });
}

describeTheme("light", results.light);
describeTheme("dark", results.dark);

describe("token contrast catalogue", () => {
  it("has unique pair ids", () => {
    const ids = CONTRAST_CHECKS.map((check) => check.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has at least one check for every text colour role", () => {
    const roles = [
      "--color-text",
      "--color-text-muted",
      "--color-accent",
      "--color-accent-hover",
      "--color-on-accent",
      "--color-secondary",
      "--color-stamp",
      "--color-success",
      "--color-danger",
      "--color-on-inverse",
      "--color-on-inverse-muted",
      "--color-on-inverse-accent",
      "--color-focus-on-inverse",
      "--color-on-note",
      "--color-on-note-muted",
      "--color-focus",
    ];
    for (const role of roles) {
      expect(
        CONTRAST_CHECKS.some((check) => check.foreground === role),
        role,
      ).toBe(true);
    }
  });

  it("throws when a semantic token cannot be resolved", () => {
    expect(() => evaluateContrast({})).toThrow(/Cannot resolve contrast pair/);
  });
});

describe("parseTokenCss — edge cases", () => {
  it("ignores comments and resolves light/dark overrides", () => {
    const sample = parseTokenCss(`
      /* :root { --fake: #000000; } */
      :root { --a: #111111; --b: var(--a); }
      :root, [data-theme="light"] { --c: #222222; }
      [data-theme="dark"] { --a: #eeeeee; --c: #dddddd; }
    `);
    expect(sample.light["--b"]).toBe("var(--a)");
    expect(resolveColor(sample.light, "--b")).toBe("#111111");
    expect(resolveColor(sample.light, "--c")).toBe("#222222");
    expect(resolveColor(sample.dark, "--b")).toBe("#eeeeee");
    expect(resolveColor(sample.dark, "--c")).toBe("#dddddd");
  });

  it("returns null for cycles and non-hex values", () => {
    const sample: ThemeTokens = {
      light: { "--a": "var(--b)", "--b": "var(--a)", "--c": "rgba(0, 0, 0, 0.2)" },
      dark: {},
    };
    expect(resolveColor(sample.light, "--a")).toBeNull();
    expect(resolveColor(sample.light, "--c")).toBeNull();
    expect(resolveColor(sample.light, "--missing")).toBeNull();
  });
});

describe("design-tokens catalogue matches tokens.css", () => {
  it("light primitives are in sync", () => {
    for (const primitive of LIGHT_PRIMITIVES) {
      if (!primitive.hex.startsWith("#")) continue;
      expect(resolveColor(tokens.light, primitive.cssVar), primitive.cssVar).toBe(
        primitive.hex.toLowerCase(),
      );
    }
  });

  it("dark primitives are in sync", () => {
    for (const primitive of DARK_PRIMITIVES) {
      if (!primitive.hex.startsWith("#")) continue;
      expect(resolveColor(tokens.dark, primitive.cssVar), primitive.cssVar).toBe(
        primitive.hex.toLowerCase(),
      );
    }
  });
});

describe("documented contrast table (docs/02-DESIGN-SYSTEM.md §3.3)", () => {
  interface Row {
    lightFg: string;
    darkFg: string;
    light: [bg: number, raised: number];
    dark: [bg: number, raised: number];
  }

  const rows: Row[] = [
    { lightFg: "--ink", darkFg: "--ink", light: [13.32, 14.03], dark: [13.84, 12.36] },
    { lightFg: "--ink-muted", darkFg: "--ink-muted", light: [5.78, 6.09], dark: [9.07, 8.1] },
    {
      lightFg: "--matcha-700",
      darkFg: "--matcha-300",
      light: [7.26, 7.64],
      dark: [8.64, 7.71],
    },
    { lightFg: "--matcha-600", darkFg: "--matcha-400", light: [4.77, 5.02], dark: [6.91, 6.17] },
    {
      lightFg: "--hojicha-600",
      darkFg: "--hojicha-300",
      light: [5.21, 5.49],
      dark: [8.65, 7.73],
    },
    {
      lightFg: "--persimmon-600",
      darkFg: "--persimmon-300",
      light: [4.82, 5.07],
      dark: [6.57, 5.87],
    },
  ];

  const ratio = (map: ThemeTokens["light"], fgToken: string, bgToken: string): number => {
    const fg = resolveColor(map, fgToken);
    const bg = resolveColor(map, bgToken);
    if (!fg || !bg) throw new Error(`Missing ${fgToken} / ${bgToken}`);
    return Math.round(contrastRatio(fg, bg) * 100) / 100;
  };

  for (const row of rows) {
    it(`${row.lightFg} / ${row.darkFg} khớp bảng đã tính`, () => {
      expect(ratio(tokens.light, row.lightFg, "--paper")).toBe(row.light[0]);
      expect(ratio(tokens.light, row.lightFg, "--paper-raised")).toBe(row.light[1]);
      expect(ratio(tokens.dark, row.darkFg, "--paper")).toBe(row.dark[0]);
      expect(ratio(tokens.dark, row.darkFg, "--paper-raised")).toBe(row.dark[1]);
    });
  }

  it("matcha-500 is decorative only (below AA on light paper)", () => {
    expect(ratio(tokens.light, "--matcha-500", "--paper")).toBe(3.09);
    expect(ratio(tokens.light, "--matcha-500", "--paper-raised")).toBe(3.26);
    expect(ratio(tokens.light, "--matcha-500", "--paper")).toBeLessThan(4.5);
    expect(ratio(tokens.light, "--matcha-500", "--paper-raised")).toBeLessThan(4.5);
  });
});
