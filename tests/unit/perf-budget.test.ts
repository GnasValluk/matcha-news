import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (...segments: string[]): string => readFileSync(path.join(root, ...segments), "utf8");

const nextConfig = read("next.config.ts");
const layoutSource = read("src", "app", "layout.tsx");
const globalErrorSource = read("src", "app", "global-error.tsx");
const errorSource = read("src", "app", "error.tsx");
const mastheadSource = read("src", "components", "editorial", "masthead.tsx");
const mobileMenuSource = read("src", "components", "editorial", "mobile-menu.tsx");
const siteSource = read("src", "lib", "site.ts");
const siteIndexingSource = read("src", "lib", "site-indexing.ts");
const tokensCss = read("src", "styles", "tokens.css");
const textureCss = read("src", "styles", "texture.css");
const auditPerfSource = read("scripts", "audit-perf.mjs");
const packageJson = JSON.parse(read("package.json")) as {
  scripts: Record<string, string>;
};
const ciSource = read(".github", "workflows", "ci.yml");

function walkSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkSourceFiles(full));
    else if (/\.(?:ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe("performance budget a11y/perf hardening (P2-12)", () => {
  it("serves raster images as AVIF then WebP via next/image", () => {
    expect(nextConfig).toMatch(/images:\s*\{/);
    const formats = /formats:\s*\[([^\]]+)\]/.exec(nextConfig)?.[1] ?? "";
    const order = formats
      .split(",")
      .map((item) => item.trim().replace(/^["']|["']$/g, ""))
      .filter(Boolean);
    expect(order).toEqual(["image/avif", "image/webp"]);
  });

  it("keeps runtime env/zod out of the shared client site constants module", () => {
    const runtimeImports = siteSource
      .split(/\r?\n/)
      .filter((line) => /^\s*import\s/.test(line) && !/^\s*import\s+type\s/.test(line));
    expect(runtimeImports).toEqual([]);
    expect(siteIndexingSource).toContain('from "@/lib/env"');
    expect(siteIndexingSource).toContain("export function siteIsIndexable()");
    expect(siteIndexingSource).toContain("export function siteRobots()");
  });

  it("never imports component barrels from src (tree-shaking friendly deep imports)", () => {
    const offenders: string[] = [];
    for (const file of walkSourceFiles(path.join(root, "src"))) {
      const source = readFileSync(file, "utf8");
      if (/from\s+["']@\/components\/(?:ui|editorial)["']/.test(source)) {
        offenders.push(path.relative(root, file));
      }
    }
    expect(offenders).toEqual([]);
    expect(siteSource).not.toContain('from "@/lib/site-indexing"');
  });

  it("lazy-loads the mobile sheet menu and search dialog instead of bundling them into Masthead", () => {
    expect(mastheadSource).toContain('import dynamic from "next/dynamic"');
    expect(mastheadSource).toMatch(
      /dynamic\(\(\)\s*=>\s*import\("\.\/mobile-menu"\)\.then\(\(mod\)\s*=>\s*mod\.MobileMenu\)/,
    );
    expect(mastheadSource).toMatch(
      /dynamic\(\(\)\s*=>\s*import\("\.\/search-dialog"\)\.then\(\(mod\)\s*=>\s*mod\.SearchDialog\)/,
    );
    expect(mastheadSource.match(/ssr:\s*false/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(mastheadSource).not.toContain("@/components/ui/sheet");
    expect(mastheadSource).toContain('aria-haspopup="dialog"');
    expect(mastheadSource).toContain("aria-expanded={menuOpen}");
    expect(mastheadSource).toContain("menuMounted");

    expect(mobileMenuSource.startsWith('"use client";')).toBe(true);
    expect(mobileMenuSource).toContain('from "@/components/ui/sheet"');
    expect(mobileMenuSource).toContain("MutationObserver");
    expect(mobileMenuSource).toContain("aria-pressed={dark}");
  });

  it("keeps the route error boundary free of Masthead/Footer chunks", () => {
    expect(errorSource).not.toContain("@/components/editorial/masthead");
    expect(errorSource).not.toContain("@/components/editorial/footer");
    expect(errorSource).toContain('id="main-content"');
    expect(errorSource).toContain("ErrorPanel");
  });

  it("renders a skip link to #main-content in layout and global-error", () => {
    expect(layoutSource).toContain('href="#main-content"');
    expect(globalErrorSource).toContain('href="#main-content"');
    // global-error thay thế toàn bộ root layout nên phải tự dựng cả đích đến của skip link.
    expect(globalErrorSource).toContain('id="main-content"');
  });

  it("lightens paper grain cost and avoids floating above overlays", () => {
    expect(tokensCss).toContain("--z-grain: 10;");
    expect(tokensCss).toContain("--z-dialog: 50;");
    expect(textureCss).toContain("numOctaves='1'");
    expect(textureCss).not.toContain("numOctaves='2'");
  });

  it("wires audit:perf into package scripts and CI after the a11y audit", () => {
    expect(existsSync(path.join(root, "scripts", "audit-perf.mjs"))).toBe(true);
    expect(packageJson.scripts["audit:perf"]).toBe("node scripts/audit-perf.mjs");
    expect(ciSource).toContain("pnpm audit:a11y");
    expect(ciSource).toContain("pnpm audit:perf");
    expect(ciSource.indexOf("pnpm audit:perf")).toBeGreaterThan(ciSource.indexOf("pnpm audit:a11y"));
  });

  it("enforces the documented budgets (docs/03 §13) in audit-perf", () => {
    for (const expected of [
      "articleJsGzipKb: 200",
      "homeJsGzipKb: 200",
      "cssGzipKb: 50",
      "fontPreloadKb: 150",
      "heroImageKb: 250",
      "thirdPartyRequests: 2",
    ]) {
      expect(auditPerfSource).toContain(expected);
    }
    // Legacy browsers receive the noModule polyfill; it must not count toward modern JS budget.
    expect(auditPerfSource).toContain('if ("nomodule" in attrs) continue;');
    expect(auditPerfSource).toContain('zlib.gzipSync(buffer, { level: 9 })');
    // Ngân sách JS đã được chủ dự án nâng lên 200KB nên phải chặn CI như các ngân sách khác.
    expect(auditPerfSource).not.toContain("jsWarning");
    expect(auditPerfSource).not.toContain("strictJs");
    expect(auditPerfSource).toContain("--verbose");
  });
});
