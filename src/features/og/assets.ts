/**
 * Đọc font TTF + asset tĩnh cho route OG (server-only, Node runtime).
 *
 * Font/asset nằm trong repo (`src/assets/fonts`, `public/...`) để không phụ
 * thuộc mạng lúc render. `next.config.ts` khai báo `outputFileTracingIncludes`
 * cho các file này khi deploy serverless.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { BRAND_ASSETS } from "@/lib/brand";
import { ILLUSTRATION_SECTION_KITS } from "@/lib/illustrations";
import { MASCOT_ASSETS } from "@/lib/mascot";

export const OG_FONT_FILES = {
  displaySemiBold: "Fraunces72pt-SemiBold.ttf",
  uiSemiBold: "BeVietnamPro-SemiBold.ttf",
  uiRegular: "BeVietnamPro-Regular.ttf",
} as const;

export type OgFontWeight = 400 | 600;

export interface OgFont {
  name: string;
  data: ArrayBuffer;
  weight: OgFontWeight;
  style: "normal";
}

export const OG_FONT_NAMES = {
  display: "Fraunces",
  ui: "Be Vietnam Pro",
} as const;

export const OG_WORDMARK_PATH = BRAND_ASSETS.wordmarkHorizontalLight;
export const OG_FALLBACK_PATH = BRAND_ASSETS.ogLogo;

const ALLOWED_ASSET_PATHS: ReadonlySet<string> = new Set([
  OG_WORDMARK_PATH,
  MASCOT_ASSETS.face512,
  ...ILLUSTRATION_SECTION_KITS.map((kit) => kit.spot),
]);

function publicFilePath(publicPath: string): string {
  const relative = publicPath.replace(/^\/+/, "");
  return path.join(process.cwd(), "public", ...relative.split("/"));
}

function toArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  ) as ArrayBuffer;
}

let fontsCache: OgFont[] | null = null;

/** Đọc 3 file TTF một lần cho cả tiến trình (Node runtime). */
export function loadOgFonts(): OgFont[] {
  if (fontsCache) return fontsCache;
  const dir = path.join(process.cwd(), "src", "assets", "fonts");
  const read = (file: string): ArrayBuffer => toArrayBuffer(readFileSync(path.join(dir, file)));
  fontsCache = [
    {
      name: OG_FONT_NAMES.display,
      data: read(OG_FONT_FILES.displaySemiBold),
      weight: 600,
      style: "normal",
    },
    {
      name: OG_FONT_NAMES.ui,
      data: read(OG_FONT_FILES.uiSemiBold),
      weight: 600,
      style: "normal",
    },
    {
      name: OG_FONT_NAMES.ui,
      data: read(OG_FONT_FILES.uiRegular),
      weight: 400,
      style: "normal",
    },
  ];
  return fontsCache;
}

const dataUriCache = new Map<string, string>();

/** Chỉ nạp các asset nằm trong allowlist tĩnh; đường dẫn lạ rơi về mặt Matchi. */
export function loadOgAssetDataUri(publicPath: string): string {
  const safePath = ALLOWED_ASSET_PATHS.has(publicPath) ? publicPath : MASCOT_ASSETS.face512;
  const cached = dataUriCache.get(safePath);
  if (cached) return cached;
  const mime = safePath.endsWith(".svg") ? "image/svg+xml" : "image/png";
  const bytes = readFileSync(publicFilePath(safePath));
  const uri = `data:${mime};base64,${bytes.toString("base64")}`;
  dataUriCache.set(safePath, uri);
  return uri;
}

export function loadOgWordmarkDataUri(): string {
  return loadOgAssetDataUri(OG_WORDMARK_PATH);
}

let fallbackCache: Buffer | null = null;

/** PNG thương hiệu tĩnh 1200×630 dùng khi thiếu dữ liệu/render lỗi/quá thời gian. */
export function loadOgFallbackPng(): Buffer {
  fallbackCache ??= readFileSync(publicFilePath(OG_FALLBACK_PATH));
  return fallbackCache;
}
