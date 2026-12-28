import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Ảnh raster (media bài viết/avatar) ưu tiên AVIF rồi WebP; SVG public giữ unoptimized.
  images: {
    formats: ["image/avif", "image/webp"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Autosave Tiptap (P3-04) gửi JSON tối đa 200.000 ký tự + 10.000 node tiếng Việt
  // (UTF-8 nhiều byte/ký tự); mặc định 1MB của Next 16 quá sát nên nâng có chủ đích.
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  // Font TTF + asset tĩnh được route OG đọc bằng fs (Node runtime) — trace kèm khi deploy serverless.
  outputFileTracingIncludes: {
    "/api/og/**/*": [
      "./src/assets/fonts/*.ttf",
      "./public/brand/wordmark-horizontal-light.svg",
      "./public/brand/og-logo-1200x630.png",
      "./public/mascot/matchi-face-512.png",
      "./public/illustrations/spots/*.svg",
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
