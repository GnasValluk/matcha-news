import type { Metadata } from "next";
import { Be_Vietnam_Pro, Fraunces, Newsreader } from "next/font/google";
import { getClientEnv } from "@/lib/env";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, siteRobots } from "@/lib/site";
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
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-ui",
  preload: false,
  adjustFontFallback: true,
  fallback: ["system-ui", "Segoe UI", "sans-serif"],
});

const { NEXT_PUBLIC_SITE_URL } = getClientEnv();

export const metadata: Metadata = {
  metadataBase: new URL(NEXT_PUBLIC_SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  robots: siteRobots(),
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
