import Link from "next/link";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export default function HomePage() {
  return (
    <main id="main-content" className="min-h-dvh bg-page text-ink">
      <div className="mx-auto flex min-h-dvh max-w-[var(--container)] flex-col px-5 py-8 md:px-10 md:py-10">
        <header className="flex items-center justify-between gap-4">
          <span className="font-heading text-h4 font-semibold tracking-tight">{SITE_NAME}</span>
          <span className="rounded-[var(--radius-xs)] border border-line bg-matcha-soft px-2 py-1 font-sans text-label text-matcha uppercase">
            Số 00 · Đang dựng nền
          </span>
        </header>

        <section className="flex flex-1 flex-col justify-center py-16 md:py-24">
          <p className="font-sans text-label text-hojicha uppercase">Tạp chí số · Đang ủ</p>
          <h1 className="mt-5 max-w-5xl font-heading text-display-xl text-ink">
            Tin tức ủ chậm.
            <span className="block text-matcha">Góc nhìn chín kỹ.</span>
          </h1>
          <p className="mt-8 max-w-2xl font-prose text-dek text-muted">
            Một tạp chí nhỏ viết về thời cuộc, văn hoá, công nghệ và đời sống — chậm rãi để tử tế,
            kỹ lưỡng để đáng tin.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href="/lab"
              className="inline-flex min-h-11 items-center rounded-[var(--radius-sm)] bg-matcha px-5 py-2.5 font-sans text-ui font-semibold text-on-matcha shadow-[var(--shadow-print)] transition-colors duration-[var(--duration-fast)] hover:bg-matcha-hover"
            >
              Xem bảng thử token (/lab)
            </Link>
            <span className="font-sans text-caption text-muted">{SITE_TAGLINE}</span>
          </div>
        </section>

        <footer className="border-t border-line pt-6 font-sans text-caption text-muted">
          Phase 0 — Foundation. Nội dung đầy đủ sẽ lên kệ ở các phase tiếp theo.
        </footer>
      </div>
    </main>
  );
}
