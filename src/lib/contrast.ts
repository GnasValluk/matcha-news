/**
 * WCAG 2.x contrast math — pure, dependency-free, dùng cho test token và styleguide.
 * Chỉ nhận màu hex (rgb/rgba chưa cần cho cặp chữ/nền vì token chữ đều là hex).
 */

export type WcagLevel = "AA" | "AAA" | "AA-large" | "UI";

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

const HEX_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Chuẩn hoá `#RGB` / `#RRGGBB` về `#rrggbb`; trả `null` nếu không phải hex. */
export function normaliseHex(hex: string): string | null {
  const value = hex.trim();
  if (!HEX_PATTERN.test(value)) return null;
  const raw = value.slice(1).toLowerCase();
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((char) => char + char)
          .join("")
      : raw;
  return `#${full}`;
}

export function hexToRgb(hex: string): Rgb | null {
  const normalised = normaliseHex(hex);
  if (!normalised) return null;
  const value = Number.parseInt(normalised.slice(1), 16);
  return { r: (value >> 16) & 0xff, g: (value >> 8) & 0xff, b: value & 0xff };
}

/** Relative luminance theo WCAG 2.x (sRGB). */
export function relativeLuminance({ r, g, b }: Rgb): number {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** Tỷ lệ tương phản giữa hai màu hex (1–21). */
export function contrastRatio(foreground: string, background: string): number {
  const fg = hexToRgb(foreground);
  const bg = hexToRgb(background);
  if (!fg || !bg) {
    throw new Error(`Unsupported colour pair: ${foreground} / ${background} (hex required)`);
  }
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/** Ngưỡng tối thiểu theo chuẩn (chữ thường AA 4.5, AAA 7, chữ lớn/UI 3). */
export function minimumRatio(level: WcagLevel): number {
  switch (level) {
    case "AAA":
      return 7;
    case "AA":
      return 4.5;
    case "AA-large":
    case "UI":
      return 3;
  }
}

export function roundRatio(ratio: number): number {
  return Math.round(ratio * 100) / 100;
}
