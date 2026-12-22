import { QA_CHECKLIST, type QaMode } from "@/lib/lab-qa";

const MODE_LABEL: Record<QaMode, string> = {
  auto: "Tự động",
  manual: "Thủ công",
  hybrid: "Tự động + thủ công",
};

const MODE_CLASS: Record<QaMode, string> = {
  auto: "border-matcha text-matcha",
  manual: "border-hojicha text-hojicha",
  hybrid: "border-ink text-ink",
};

const AUTOMATED_CHECKS = [
  {
    command: "pnpm check",
    detail:
      "ESLint + TypeScript strict + Vitest (contrast token, typography, texture, mascot, illustration, UI kit, editorial…).",
  },
  {
    command: "pnpm build",
    detail: "Next.js build tĩnh, gồm /lab với metadata robots noindex, nofollow.",
  },
  {
    command: "pnpm audit:a11y",
    detail:
      "axe-core + jsdom chạy trên HTML tĩnh của /lab sau build; đỏ nếu có lỗi serious/critical. Màu được kiểm riêng bằng token-contrast.test.ts vì jsdom không đo layout.",
  },
] as const;

export function QaShowcase() {
  return (
    <div className="space-y-8">
      <div className="grid gap-4 lg:grid-cols-3">
        {AUTOMATED_CHECKS.map((check) => (
          <article
            key={check.command}
            className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)]"
          >
            <p className="font-mono text-label break-all text-ink">{check.command}</p>
            <p className="mt-2 font-sans text-caption text-muted">{check.detail}</p>
          </article>
        ))}
      </div>

      <section aria-labelledby="qa-checklist-title">
        <h3 id="qa-checklist-title" className="font-heading text-h3 text-ink">
          Checklist QA thiết kế (12 mục)
        </h3>
        <p className="mt-2 max-w-3xl font-sans text-caption text-muted">
          Đối chiếu với <code className="font-mono">docs/02-DESIGN-SYSTEM.md</code> §13. Nhãn cho
          biết mục nào đã có bằng chứng tự động trong CI; các mục “Thủ công” vẫn phải được kiểm tra
          trên trình duyệt thật ở 360/768/1440px, dark mode, bàn phím và trình đọc màn hình trước
          launch (P5-03).
        </p>
        <ol className="mt-5 grid gap-4 md:grid-cols-2">
          {QA_CHECKLIST.map((item, index) => (
            <li
              key={item.id}
              className="rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-sans text-label text-ink">
                  <span className="font-mono text-caption text-muted">
                    {String(index + 1).padStart(2, "0")}.
                  </span>{" "}
                  {item.title}
                </p>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 font-sans text-caption font-semibold ${MODE_CLASS[item.mode]}`}
                >
                  {MODE_LABEL[item.mode]}
                </span>
              </div>
              <p className="mt-2 font-sans text-caption text-muted">{item.evidence}</p>
            </li>
          ))}
        </ol>
      </section>

      <aside className="rounded-[var(--radius-md)] border border-line bg-sunk p-5">
        <p className="font-sans text-label text-hojicha uppercase">Trước khi sang Phase 2 UI</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 font-sans text-caption text-muted">
          <li>
            Brand + orchestrator duyệt bộ styleguide <code className="font-mono">/lab</code> (mục
            01–15) và ký xác nhận Gate 1.
          </li>
          <li>
            Kiểm tra thật trên trình duyệt (chiều rộng 360/768/1440px, Quán đêm, Tab/Esc, giảm
            chuyển động) — chưa có Playwright trong CI ở Phase 1.
          </li>
          <li>
            Mọi thay đổi component mới phải giữ <code className="font-mono">pnpm audit:a11y</code> 0
            lỗi serious/critical và không thêm màu/font/shadow ngoài token.
          </li>
        </ul>
      </aside>
    </div>
  );
}
