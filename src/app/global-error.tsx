"use client";

import "./globals.css";
import { ErrorPanel } from "@/features/static-pages/error-panel";

/**
 * Error boundary gốc (lỗi trong root layout) — phải tự dựng `<html><body>` vì
 * thay thế toàn bộ layout. Dùng lại `ErrorPanel` (Matchi `spilled-tea-500`).
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="vi">
      <body>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[var(--z-toast)] focus:rounded-[var(--radius-sm)] focus:bg-matcha focus:px-4 focus:py-2 focus:font-sans focus:text-ui focus:text-on-matcha"
        >
          Bỏ qua tới nội dung chính
        </a>
        <main
          id="main-content"
          className="flex min-h-dvh items-center justify-center bg-page px-5 py-12 text-ink"
        >
          <ErrorPanel reset={reset} />
        </main>
      </body>
    </html>
  );
}
