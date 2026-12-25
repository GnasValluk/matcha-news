"use client";

import { Footer, Masthead } from "@/components/editorial";
import { ErrorPanel } from "@/features/static-pages/error-panel";

/**
 * Error boundary cấp route (500) — chỉ nhận `reset`, không đọc thuộc tính
 * lỗi/stack để tránh lộ chi tiết nội bộ hoặc secret.
 */
export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <>
      <Masthead />
      <main id="main-content" className="bg-page text-ink">
        <div className="mx-auto w-full max-w-[var(--container)] px-5 py-12 md:px-8 md:py-20 xl:px-6">
          <ErrorPanel reset={reset} />
        </div>
      </main>
      <Footer />
    </>
  );
}
