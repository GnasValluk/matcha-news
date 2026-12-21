import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  hexToRgb,
  minimumRatio,
  normaliseHex,
  relativeLuminance,
  roundRatio,
} from "@/lib/contrast";

describe("normaliseHex / hexToRgb", () => {
  it("expands shorthand hex and lowercases it", () => {
    expect(normaliseHex("#FFF")).toBe("#ffffff");
    expect(normaliseHex("  #36573F ")).toBe("#36573f");
  });

  it("rejects non-hex colours", () => {
    expect(normaliseHex("rgba(0, 0, 0, 0.5)")).toBeNull();
    expect(normaliseHex("#12345")).toBeNull();
    expect(normaliseHex("matcha")).toBeNull();
  });

  it("parses channels", () => {
    expect(hexToRgb("#36573F")).toEqual({ r: 54, g: 87, b: 63 });
    expect(hexToRgb("#000")).toEqual({ r: 0, g: 0, b: 0 });
  });
});

describe("relativeLuminance", () => {
  it("is 1 for white and 0 for black", () => {
    expect(relativeLuminance({ r: 255, g: 255, b: 255 })).toBeCloseTo(1, 5);
    expect(relativeLuminance({ r: 0, g: 0, b: 0 })).toBeCloseTo(0, 5);
  });
});

describe("contrastRatio", () => {
  it("gives 21:1 for black on white", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
  });

  it("is symmetric", () => {
    expect(contrastRatio("#36573F", "#F7F2E7")).toBeCloseTo(contrastRatio("#F7F2E7", "#36573F"), 8);
  });

  it("is 1:1 for identical colours", () => {
    expect(contrastRatio("#F7F2E7", "#F7F2E7")).toBeCloseTo(1, 8);
  });

  it("matches the documented matcha-700 on paper ratio", () => {
    expect(roundRatio(contrastRatio("#36573F", "#F7F2E7"))).toBe(7.26);
  });

  it("throws for unsupported colours", () => {
    expect(() => contrastRatio("rgba(0, 0, 0, 0.5)", "#ffffff")).toThrow(/hex required/);
  });
});

describe("minimumRatio", () => {
  it("returns the WCAG thresholds", () => {
    expect(minimumRatio("AA")).toBe(4.5);
    expect(minimumRatio("AAA")).toBe(7);
    expect(minimumRatio("AA-large")).toBe(3);
    expect(minimumRatio("UI")).toBe(3);
  });
});
