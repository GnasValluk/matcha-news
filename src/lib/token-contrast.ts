/**
 * Đọc token màu trực tiếp từ src/styles/tokens.css (nguồn sự thật duy nhất)
 * và kiểm tra tương phản các cặp chữ/nền ngữ nghĩa ở cả light lẫn dark.
 */
import {
  contrastRatio,
  minimumRatio,
  normaliseHex,
  roundRatio,
  type WcagLevel,
} from "@/lib/contrast";

export type TokenMap = Readonly<Record<string, string>>;

export interface ThemeTokens {
  light: TokenMap;
  dark: TokenMap;
}

const COMMENT_PATTERN = /\/\*[\s\S]*?\*\//g;
const BLOCK_PATTERN = /([^{}]+)\{([^{}]*)\}/g;
const VAR_PATTERN = /^var\(\s*(--[a-z0-9-]+)\s*\)$/i;

function parseDeclarations(body: string): Record<string, string> {
  const declarations: Record<string, string> = {};
  for (const part of body.split(";")) {
    const colon = part.indexOf(":");
    if (colon === -1) continue;
    const name = part.slice(0, colon).trim();
    const value = part.slice(colon + 1).trim();
    if (name.startsWith("--") && value) {
      declarations[name] = value;
    }
  }
  return declarations;
}

/**
 * tokens.css gồm 3 nhóm block:
 *   :root { primitives light }
 *   :root, [data-theme="light"] { semantic light }
 *   [data-theme="dark"] { primitives dark + semantic dark }
 * Dark kế thừa toàn bộ base rồi ghi đè.
 */
export function parseTokenCss(css: string): ThemeTokens {
  const source = css.replace(COMMENT_PATTERN, "");
  const base: Record<string, string> = {};
  const darkOverrides: Record<string, string> = {};

  for (const match of source.matchAll(BLOCK_PATTERN)) {
    const selector = (match[1] ?? "").trim();
    const body = match[2] ?? "";
    if (selector.includes("@")) continue;
    const declarations = parseDeclarations(body);
    if (selector.includes('[data-theme="dark"]')) {
      Object.assign(darkOverrides, declarations);
    } else if (selector.includes(":root") || selector.includes('[data-theme="light"]')) {
      Object.assign(base, declarations);
    }
  }

  return { light: { ...base }, dark: { ...base, ...darkOverrides } };
}

/** Lần theo chuỗi `var(--x)` và trả về hex `#rrggbb`; `null` nếu không phải màu hex. */
export function resolveColor(map: TokenMap, token: string): string | null {
  let current: string | undefined = map[token];
  const seen = new Set<string>([token]);

  while (current && VAR_PATTERN.test(current)) {
    const ref = VAR_PATTERN.exec(current)?.[1];
    if (!ref || seen.has(ref)) return null;
    seen.add(ref);
    current = map[ref];
  }

  return current ? normaliseHex(current) : null;
}

export interface ContrastCheck {
  /** Định danh duy nhất, dạng `<fg> on <bg>`. */
  id: string;
  foreground: string;
  background: string;
  level: WcagLevel;
  usage: string;
}

export interface ContrastResult extends ContrastCheck {
  foregroundHex: string;
  backgroundHex: string;
  ratio: number;
  required: number;
  pass: boolean;
}

const ON_SURFACES = ["--color-bg", "--color-surface"] as const;
const ALL_SURFACES = ["--color-bg", "--color-surface", "--color-surface-muted"] as const;

function pairs(
  foreground: string,
  backgrounds: readonly string[],
  level: WcagLevel,
  usage: string,
): ContrastCheck[] {
  return backgrounds.map((background) => ({
    id: `${foreground} on ${background}`,
    foreground,
    background,
    level,
    usage,
  }));
}

/**
 * Mọi cặp chữ/nền được phép dùng trong component.
 * Lưu ý: --color-stamp / --color-success / --color-danger chỉ đạt AA trên
 * --color-bg & --color-surface (không đặt trên --color-surface-muted ở light).
 */
export const CONTRAST_CHECKS: readonly ContrastCheck[] = [
  ...pairs("--color-text", ALL_SURFACES, "AAA", "Thân bài, tiêu đề"),
  ...pairs("--color-text", ["--color-accent-soft"], "AA", "Chữ trong callout/tag nhạt"),
  ...pairs("--color-text-muted", ALL_SURFACES, "AA", "Meta, caption, chữ phụ"),
  ...pairs("--color-accent", ["--color-bg", "--color-surface"], "AAA", "Link, accent chính"),
  ...pairs(
    "--color-accent",
    ["--color-surface-muted", "--color-accent-soft"],
    "AA",
    "Accent trên nền phụ",
  ),
  ...pairs(
    "--color-accent-hover",
    ["--color-bg", "--color-surface", "--color-accent-soft"],
    "AAA",
    "Link hover, nút hover",
  ),
  ...pairs(
    "--color-on-accent",
    ["--color-accent", "--color-accent-hover"],
    "AAA",
    "Chữ trên nút primary",
  ),
  ...pairs("--color-secondary", ON_SURFACES, "AA", "Accent hojicha (nhãn)"),
  ...pairs("--color-stamp", ON_SURFACES, "AA", "Con dấu, nhấn đỏ son"),
  ...pairs("--color-success", ON_SURFACES, "AA", "Trạng thái thành công"),
  ...pairs("--color-danger", ON_SURFACES, "AA", "Lỗi, trạng thái nguy hiểm"),
  ...pairs(
    "--color-on-accent",
    ["--color-danger", "--color-success"],
    "AA",
    "Chữ trên nền trạng thái",
  ),
  ...pairs(
    "--color-on-accent",
    ["--color-secondary"],
    "AA",
    "Chữ trên huy hiệu lịch đăng / màu hojicha",
  ),
  ...pairs("--color-on-inverse", ["--color-inverse-surface"], "AAA", "Chữ trên tooltip/nền đảo"),
  ...pairs(
    "--color-on-inverse-muted",
    ["--color-inverse-surface"],
    "AAA",
    "Chữ phụ trên footer/nền đảo",
  ),
  ...pairs(
    "--color-on-inverse-accent",
    ["--color-inverse-surface"],
    "AA",
    "Link/accent trên footer/nền đảo",
  ),
  ...pairs(
    "--color-focus-on-inverse",
    ["--color-inverse-surface"],
    "UI",
    "Focus ring trên nền đảo (non-text 3:1)",
  ),
  ...pairs("--color-on-note", ["--color-note-surface"], "AAA", "Chữ trên giấy note Matcha chọn"),
  ...pairs(
    "--color-on-note-muted",
    ["--color-note-surface"],
    "AA",
    "Chữ phụ trên giấy note Matcha chọn",
  ),
  ...pairs("--color-focus", ALL_SURFACES, "UI", "Focus ring (non-text 3:1)"),
];

export function evaluateContrast(
  map: TokenMap,
  checks: readonly ContrastCheck[] = CONTRAST_CHECKS,
): ContrastResult[] {
  return checks.map((check) => {
    const foregroundHex = resolveColor(map, check.foreground);
    const backgroundHex = resolveColor(map, check.background);
    if (!foregroundHex || !backgroundHex) {
      throw new Error(`Cannot resolve contrast pair: ${check.id}`);
    }
    const raw = contrastRatio(foregroundHex, backgroundHex);
    const required = minimumRatio(check.level);
    return {
      ...check,
      foregroundHex,
      backgroundHex,
      ratio: roundRatio(raw),
      required,
      pass: raw >= required,
    };
  });
}

export function evaluateThemes(tokens: ThemeTokens): {
  light: ContrastResult[];
  dark: ContrastResult[];
} {
  return {
    light: evaluateContrast(tokens.light),
    dark: evaluateContrast(tokens.dark),
  };
}
