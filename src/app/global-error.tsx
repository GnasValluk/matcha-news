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
