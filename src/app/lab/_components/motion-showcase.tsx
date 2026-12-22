"use client";

import { useState } from "react";
import { MOTION_TOKENS } from "@/lib/design-tokens";

export function MotionShowcase() {
  const [replay, setReplay] = useState(0);

  return (
    <div className="space-y-8">
      <div className="overflow-x-auto rounded-[var(--radius-md)] border border-line bg-sheet">
        <table className="w-full min-w-[620px] text-left font-sans text-caption">
          <caption className="sr-only">
            Token chuyển động trong tokens.css: thời lượng và đường cong easing
          </caption>
          <thead className="border-b border-line text-label text-hojicha uppercase">
            <tr>
              <th scope="col" className="px-4 py-3">
                Token
              </th>
              <th scope="col" className="px-4 py-3">
                Giá trị
              </th>
              <th scope="col" className="px-4 py-3">
                Dùng cho
              </th>
            </tr>
          </thead>
          <tbody>
            {MOTION_TOKENS.map((token) => (
              <tr key={token.cssVar} className="border-b border-line align-top last:border-b-0">
                <td className="px-4 py-3 font-mono text-caption break-all text-ink">
                  {token.cssVar}
                </td>
                <td className="px-4 py-3 font-mono text-caption break-all text-ink">
                  {token.value}
                </td>
                <td className="px-4 py-3 text-muted">{token.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)]">
          <p className="font-sans text-label text-hojicha uppercase">
            Vào màn hình · slow + gentle
          </p>
          <div
            key={replay}
            className="lab-motion-enter mt-4 rounded-[var(--radius-sm)] border border-line bg-page p-4"
          >
            <p className="font-sans text-label text-ink">Thẻ bài mới</p>
            <p className="mt-1 font-sans text-caption text-muted">
              Fade và trượt lên 10px bằng <code className="font-mono">--duration-slow</code> +{" "}
              <code className="font-mono">--ease-gentle</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setReplay((value) => value + 1)}
            className="mt-4 inline-flex min-h-11 items-center rounded-[var(--radius-sm)] border-[1.5px] border-ink px-4 py-2 font-sans text-ui font-medium text-ink"
          >
            Chạy lại chuyển động
          </button>
        </article>

        <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)]">
          <p className="font-sans text-label text-hojicha uppercase">Nhấc thẻ · base + gentle</p>
          <a
            href="#chuyen-dong"
            className="lab-motion-lift mt-4 block rounded-[var(--radius-sm)] border border-line bg-page p-4 shadow-[var(--shadow-paper)]"
          >
            <span className="block font-sans text-label text-ink">Thẻ bài mẫu</span>
            <span className="mt-1 block font-sans text-caption text-muted">
              Di chuột hoặc Tab tới đây: thẻ nhấc 2px, bóng tăng nhẹ.
            </span>
          </a>
          <button
            type="button"
            className="lab-motion-press mt-4 inline-flex min-h-11 items-center rounded-[var(--radius-sm)] bg-matcha px-4 py-2 font-sans text-ui font-semibold text-on-matcha shadow-[var(--shadow-print)]"
          >
            Giữ chuột / Space — xem nhấn 1px
          </button>
        </article>

        <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:col-span-2">
          <p className="font-sans text-label text-hojicha uppercase">
            Ambient · hơi trà (chu kỳ <code className="font-mono">--duration-ambient</code>)
          </p>
          <div className="mt-4 flex items-end gap-6 rounded-[var(--radius-sm)] border border-line bg-page p-5">
            <div className="flex h-20 items-end gap-2" aria-hidden="true">
              {[0.15, 0.35, 0.55].map((delay) => (
                <span
                  key={delay}
                  className="lab-motion-steam block h-14 w-2 rounded-full bg-[var(--matcha-200)]"
                  style={{ animationDelay: `calc(var(--duration-ambient) * ${delay})` }}
                />
              ))}
            </div>
            <p className="max-w-xl font-sans text-caption text-muted">
              Chuyển động nền rất chậm, chỉ để gợi chất liệu; không nhún nhảy, không gây mất tập
              trung khi đọc. Toàn bộ animation/transition tự tắt khi{" "}
              <code className="font-mono">prefers-reduced-motion: reduce</code> (xem{" "}
              <code className="font-mono">src/styles/base.css</code> và{" "}
              <code className="font-mono">src/styles/lab.css</code>).
            </p>
          </div>
        </article>
      </div>

      <p className="max-w-3xl font-sans text-caption text-muted">
        Không dùng parallax theo cuộn, scroll-jacking, carousel tự chạy, video nền tự phát hay hiệu
        ứng lật 3D. Hover/focus chỉ nhấc 2px bằng token thời lượng ngắn; Sheet/Dialog fade-trượt
        bằng token base/slow.
      </p>
    </div>
  );
}
