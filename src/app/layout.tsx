import type { Metadata } from "next";
import { Be_Vietnam_Pro, Fraunces, Newsreader } from "next/font/google";
import { BRAND_ASSETS, BRAND_DIMENSIONS } from "@/lib/brand";
import { getClientEnv } from "@/lib/env";
import { normalizeSiteOrigin } from "@/lib/seo/url";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import { siteRobots } from "@/lib/site-indexing";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

// adjustFontFallback tạo @font-face fallback có size-adjust theo metric thật của
// font → văn bản chiếm đúng chiều cao trước khi font tải xong, hạn chế CLS.
// Chỉ preload 2 font dùng above-the-fold; Be Vietnam Pro tải sau (preload: false).
const fraunces = Fraunces({
  subsets: ["vietnamese", "latin"],
  display: "swap",
  variable: "--font-display",
  preload: true,
  adjustFontFallback: true,
  fallback: ["Georgia", "Times New Roman", "serif"],
});

const newsreader = Newsreader({
  subsets: ["vietnamese", "latin"],
  display: "swap",
  variable: "--font-body",
  preload: true,
  adjustFontFallback: true,
  fallback: ["Georgia", "Times New Roman", "serif"],
});

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-ui",
  preload: false,
  adjustFontFallback: true,
  fallback: ["system-ui", "Segoe UI", "sans-serif"],
});

const { NEXT_PUBLIC_SITE_URL } = getClientEnv();
const SITE_ORIGIN = normalizeSiteOrigin(NEXT_PUBLIC_SITE_URL);
const DEFAULT_TITLE = `${SITE_NAME} — ${SITE_TAGLINE}`;
const OG_IMAGE = BRAND_DIMENSIONS.ogLogo;

export const metadata: Metadata = {
  metadataBase: new URL(NEXT_PUBLIC_SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: DEFAULT_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  robots: siteRobots(),
  icons: {
    icon: [
      { url: BRAND_ASSETS.mark, type: "image/svg+xml" },
      {
        url: BRAND_ASSETS.favicon32,
        sizes: `${BRAND_DIMENSIONS.favicon32.width}x${BRAND_DIMENSIONS.favicon32.height}`,
        type: "image/png",
      },
      {
        url: BRAND_ASSETS.favicon16,
        sizes: `${BRAND_DIMENSIONS.favicon16.width}x${BRAND_DIMENSIONS.favicon16.height}`,
        type: "image/png",
      },
    ],
    apple: [
      {
        url: BRAND_ASSETS.appleTouchIcon,
        sizes: `${BRAND_DIMENSIONS.appleTouchIcon.width}x${BRAND_DIMENSIONS.appleTouchIcon.height}`,
        type: "image/png",
      },
    ],
    shortcut: BRAND_ASSETS.favicon32,
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: SITE_NAME,
    title: DEFAULT_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: BRAND_ASSETS.ogLogo,
        width: OG_IMAGE.width,
        height: OG_IMAGE.height,
        type: "image/png",
        alt: DEFAULT_TITLE,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: BRAND_ASSETS.ogLogo, alt: DEFAULT_TITLE }],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="vi"
      className={`${fraunces.variable} ${newsreader.variable} ${beVietnamPro.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {/* RSS/JSON Feed autodiscovery trên mọi trang (docs/04 §2.2). */}
        <link
          rel="alternate"
          type="application/rss+xml"
          title={`${SITE_NAME} — RSS`}
          href={`${SITE_ORIGIN}/rss.xml`}
        />
        <link
          rel="alternate"
          type="application/feed+json"
          title={`${SITE_NAME} — JSON Feed`}
          href={`${SITE_ORIGIN}/feed.json`}
        />
      </head>
      <body>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[var(--z-toast)] focus:rounded-[var(--radius-sm)] focus:bg-matcha focus:px-4 focus:py-2 focus:font-sans focus:text-ui focus:text-on-matcha"
        >
          Bỏ qua tới nội dung chính
        </a>
        {children}
      </body>
    </html>
  );
}
