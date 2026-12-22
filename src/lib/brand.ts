/**
 * Nguồn sự thật cho đường dẫn asset thương hiệu (P1-04).
 * File thật nằm trong public/brand/, sinh bởi scripts/export-brand-assets.mjs.
 */
export const BRAND_ASSETS = {
  mark: "/brand/mark.svg",
  favicon16: "/brand/favicon-16.png",
  favicon32: "/brand/favicon-32.png",
  appleTouchIcon: "/brand/apple-touch-icon.png",
  appIcon192: "/brand/app-icon-192.png",
  appIcon512: "/brand/app-icon-512.png",
  appIconMaskable512: "/brand/app-icon-maskable-512.png",
  socialAvatar512: "/brand/social-avatar-512.png",
  ogLogo: "/brand/og-logo-1200x630.png",
  wordmarkHorizontalLight: "/brand/wordmark-horizontal-light.svg",
  wordmarkHorizontalDark: "/brand/wordmark-horizontal-dark.svg",
  wordmarkVerticalLight: "/brand/wordmark-vertical-light.svg",
  wordmarkVerticalDark: "/brand/wordmark-vertical-dark.svg",
} as const;

/** Kích thước gốc của các asset dùng trong next/image và manifest. */
export const BRAND_DIMENSIONS = {
  mark: { width: 512, height: 512 },
  favicon16: { width: 16, height: 16 },
  favicon32: { width: 32, height: 32 },
  appleTouchIcon: { width: 180, height: 180 },
  appIcon192: { width: 192, height: 192 },
  appIcon512: { width: 512, height: 512 },
  appIconMaskable512: { width: 512, height: 512 },
  socialAvatar512: { width: 512, height: 512 },
  ogLogo: { width: 1200, height: 630 },
  wordmarkHorizontal: { width: 592, height: 98 },
  wordmarkVertical: { width: 282, height: 213 },
} as const;

/** Màu thương hiệu lấy từ primitive trong tokens.css; test đối chiếu để không lệch. */
export const BRAND_COLORS = {
  paper: "#F7F2E7",
  ink: "#1F2A22",
  inkMuted: "#536257",
  matcha700: "#36573F",
  matcha300: "#A9C293",
  matcha200: "#C9D9B7",
  kinako200: "#EFE0C2",
  persimmon: "#B14A38",
} as const;
