"use client";

import NextLink from "next/link";
import { ErrorPanel } from "@/features/static-pages/error-panel";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

/**
 * Error boundary cấp route (500) — chỉ nhận `reset`, không đọc thuộc tính
 * lỗi/stack để tránh lộ chi tiết bí mật. Khung trang tối giản để không kéo
 * Masthead/Footer (và Radix Sheet) vào JS ban đầu của mọi route.
 */
export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <>
      <header className="border-b border-line bg-page">
        <div className="mx-auto flex max-w-[var(--container)] items-center px-5 py-4 md:px-8 xl:px-6">
          <NextLink href="/" className="font-heading text-h3 text-ink">
            {SITE_NAME}
          </NextLink>
        </div>
      </header>
      <main id="main-content" className="bg-page text-ink">
        <div className="mx-auto w-full max-w-[var(--container)] px-5 py-12 md:px-8 md:py-20 xl:px-6">
          <ErrorPanel reset={reset} />
        </div>
      </main>
      <footer className="border-t border-line bg-page">
        <div className="mx-auto max-w-[var(--container)] px-5 py-6 font-sans text-caption text-muted md:px-8 xl:px-6">
          {SITE_NAME} — {SITE_TAGLINE}
        </div>
      </footer>
    </>
  );
}
