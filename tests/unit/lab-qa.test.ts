import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MOTION_TOKENS } from "@/lib/design-tokens";
import { LAB_SECTIONS, QA_CHECKLIST, type QaMode } from "@/lib/lab-qa";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");

const labSource = read("src", "app", "lab", "page.tsx");
const globalsCss = read("src", "app", "globals.css");
const tokensCss = read("src", "styles", "tokens.css");
const labCss = read("src", "styles", "lab.css");
const motionShowcase = read("src", "app", "lab", "_components", "motion-showcase.tsx");
const qaShowcase = read("src", "app", "lab", "_components", "qa-showcase.tsx");
const designDoc = read("docs", "02-DESIGN-SYSTEM.md");
const auditScript = read("scripts", "audit-a11y.mjs");
const ciWorkflow = read(".github", "workflows", "ci.yml");
const packageJson = JSON.parse(read("package.json")) as {
  scripts: Record<string, string>;
  devDependencies: Record<string, string>;
};

const SECTION_13 = designDoc.slice(
  designDoc.indexOf("## 13. Checklist QA"),
  designDoc.indexOf("## 14. Bàn giao"),
);

describe("/lab styleguide (P1-09)", () => {
  it("lists 15 sections that are all rendered with anchors on /lab", () => {
    expect(LAB_SECTIONS).toHaveLength(15);
    expect(new Set(LAB_SECTIONS.map((section) => section.id)).size).toBe(15);
    expect(LAB_SECTIONS.map((section) => section.eyebrow.slice(0, 2))).toEqual(
      Array.from({ length: 15 }, (_, index) => String(index + 1).padStart(2, "0")),
    );

    for (const section of LAB_SECTIONS) {
      expect(section.title.length, section.id).toBeGreaterThan(5);
      expect(labSource, section.id).toContain(`id="${section.id}"`);
      expect(labSource, section.id).toContain(section.eyebrow);
      expect(labSource, section.id).toContain(section.title);
    }

    expect(labSource).toContain("LAB_SECTIONS.map");
    expect(labSource).toContain("MotionShowcase");
    expect(labSource).toContain("QaShowcase");
    expect(labSource).toContain("robots: { index: false, follow: false }");
    expect(globalsCss).toContain('@import "../styles/lab.css";');
  });

  it("defines the 12-point QA checklist with modes and evidence", () => {
    expect(QA_CHECKLIST).toHaveLength(12);
    expect(new Set(QA_CHECKLIST.map((item) => item.id)).size).toBe(12);
    const validModes: readonly QaMode[] = ["auto", "manual", "hybrid"];
    const count = (mode: QaMode) => QA_CHECKLIST.filter((item) => item.mode === mode).length;

    for (const item of QA_CHECKLIST) {
      expect(validModes, item.id).toContain(item.mode);
      expect(item.title.length, item.id).toBeGreaterThan(20);
      expect(item.evidence.length, item.id).toBeGreaterThan(30);
    }

    expect(count("auto")).toBeGreaterThanOrEqual(4);
    expect(count("hybrid")).toBeGreaterThanOrEqual(4);
    expect(count("manual")).toBeGreaterThanOrEqual(2);

    const ids = QA_CHECKLIST.map((item) => item.id);
    for (const required of [
      "tokens",
      "vietnamese",
      "contrast",
      "responsive",
      "dark-mode",
      "keyboard",
      "reduced-motion",
      "mascot",
      "images",
      "content",
      "states",
    ]) {
      expect(ids, required).toContain(required);
    }

    expect(qaShowcase).toContain("QA_CHECKLIST.map");
    expect(qaShowcase).toContain("pnpm audit:a11y");
    expect(qaShowcase).toContain("Tự động + thủ công");
    expect(SECTION_13).toContain("## 13. Checklist QA");
    expect(SECTION_13.match(/^- \[ \]/gm) ?? []).toHaveLength(12);
  });

  it("keeps motion tokens in sync with tokens.css and reduced-motion coverage", () => {
    expect(MOTION_TOKENS).toHaveLength(6);
    expect(new Set(MOTION_TOKENS.map((token) => token.cssVar)).size).toBe(6);

    for (const token of MOTION_TOKENS) {
      expect(tokensCss, token.cssVar).toContain(`${token.cssVar}: ${token.value};`);
      expect(token.role.length, token.cssVar).toBeGreaterThan(10);
    }

    expect(labSource).toContain("14 · Chuyển động");
    expect(motionShowcase).toContain("MOTION_TOKENS.map");
    expect(motionShowcase).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(motionShowcase).not.toMatch(/\b\d+(?:\.\d+)?m?s\b/);
    expect(motionShowcase).toContain("var(--duration-ambient)");

    expect(labCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(labCss).toContain("animation: none !important;");
    expect(labCss).toContain("transition: none !important;");
    expect(labCss).not.toMatch(/\b\d+(?:\.\d+)?m?s\b/);
    expect(labCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(labCss).not.toMatch(/\.\.\/|https?:\/\//);

    for (const stylesheet of ["base.css", "ui.css", "editorial.css", "lab.css"]) {
      expect(read("src", "styles", stylesheet), stylesheet).toContain("prefers-reduced-motion");
    }
  });

  it("wires the axe-core + jsdom audit into package scripts and CI after build", () => {
    expect(existsSync(path.join(root, "scripts", "audit-a11y.mjs"))).toBe(true);
    expect(packageJson.scripts["audit:a11y"]).toBe("node scripts/audit-a11y.mjs");
    expect(packageJson.devDependencies["axe-core"]).toMatch(/^\^?\d+\.\d+\.\d+$/);
    expect(packageJson.devDependencies.jsdom).toMatch(/^\^?\d+\.\d+\.\d+$/);

    expect(auditScript).toContain('from "axe-core"');
    expect(auditScript).toContain('from "jsdom"');
    expect(auditScript).toContain('path.join(root, ".next", "server", "app", "lab.html")');
    expect(auditScript).toContain('"serious", "critical"');
    expect(auditScript).toContain("noindex, nofollow");
    expect(auditScript).toContain("process.exit(1)");

    const buildIndex = ciWorkflow.indexOf("run: pnpm build");
    const auditIndex = ciWorkflow.indexOf("run: pnpm audit:a11y");
    expect(buildIndex).toBeGreaterThan(-1);
    expect(auditIndex).toBeGreaterThan(buildIndex);
  });
});
