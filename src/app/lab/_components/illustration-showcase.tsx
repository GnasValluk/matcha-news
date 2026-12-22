import Image from "next/image";
import {
  ILLUSTRATION_COVERS,
  ILLUSTRATION_LICENSE,
  ILLUSTRATION_PATTERNS,
  ILLUSTRATION_RULES,
  ILLUSTRATION_SECTION_KITS,
  ILLUSTRATION_SPOTS,
} from "@/lib/illustrations";

export function IllustrationShowcase() {
  return (
    <div className="space-y-12">
      <section>
        <h3 className="font-heading text-h3 text-ink">5 ảnh bìa · 1600×900</h3>
        <p className="mt-2 max-w-3xl font-sans text-caption text-muted">
          SVG gốc không chứa chữ để tiêu đề H1 không bị trùng lặp; mỗi cover đi kèm bản PNG OG tĩnh
          1200×630 để dùng làm fallback khi OG động lỗi.
        </p>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          {ILLUSTRATION_COVERS.map((cover) => (
            <figure
              key={cover.id}
              className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-sheet shadow-[var(--shadow-paper)]"
            >
              <Image
                src={cover.src}
                alt={cover.alt}
                width={cover.width}
                height={cover.height}
                unoptimized
                className="h-auto w-full border-b border-line"
              />
              <figcaption className="p-4">
                <p className="font-sans text-label text-ink">
                  {cover.name} · <code className="font-mono">{cover.id}</code>
                </p>
                <p className="mt-1 font-sans text-caption text-muted">{cover.usage}</p>
                <p className="mt-2 font-mono text-caption break-all text-muted">
                  {cover.src} · {cover.ogSrc}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-heading text-h3 text-ink">Bản OG tĩnh · 1200×630</h3>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ILLUSTRATION_COVERS.map((cover) => (
            <figure
              key={cover.id}
              className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-sheet"
            >
              <Image
                src={cover.ogSrc}
                alt={`Bản OG tĩnh của bìa ${cover.name}: ${cover.alt}`}
                width={cover.ogWidth}
                height={cover.ogHeight}
                unoptimized
                className="h-auto w-full border-b border-line"
              />
              <figcaption className="p-3 font-mono text-caption break-all text-muted">
                {cover.ogSrc}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-heading text-h3 text-ink">5 spot minh hoạ trụ cột · 320×320</h3>
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {ILLUSTRATION_SPOTS.map((spot) => (
            <article
              key={spot.slug}
              className="rounded-[var(--radius-md)] border border-line bg-sheet p-4"
            >
              <div className="flex aspect-square items-center justify-center rounded-[var(--radius-sm)] border border-line bg-page p-2">
                <Image
                  src={spot.src}
                  alt={spot.alt}
                  width={spot.width}
                  height={spot.height}
                  unoptimized
                  className="h-auto w-full"
                />
              </div>
              <p className="mt-3 font-sans text-label text-ink">{spot.name}</p>
              <p className="mt-1 font-sans text-caption text-muted">{spot.usage}</p>
              <p className="mt-2 font-mono text-caption break-all text-muted">{spot.src}</p>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-heading text-h3 text-ink">5 hoạ tiết nền · 160×160 lặp liền mạch</h3>
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {ILLUSTRATION_PATTERNS.map((pattern) => (
            <article
              key={pattern.slug}
              className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-sheet"
            >
              <div
                className="flex h-40 items-center justify-center border-b border-line bg-page"
                style={{
                  backgroundImage: `url(${pattern.src})`,
                  backgroundSize: "80px 80px",
                }}
                role="img"
                aria-label={pattern.alt}
              />
              <div className="p-3">
                <p className="font-sans text-label text-ink">{pattern.name}</p>
                <p className="mt-1 font-sans text-caption text-muted">{pattern.usage}</p>
                <p className="mt-2 font-mono text-caption break-all text-muted">{pattern.src}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:p-6">
        <h3 className="font-heading text-h3 text-ink">Ghép bộ theo 5 trụ cột</h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left font-sans text-caption">
            <thead>
              <tr className="border-b border-line text-label text-hojicha uppercase">
                <th className="py-2 pr-4 font-semibold">Trụ cột</th>
                <th className="py-2 pr-4 font-semibold">Motif</th>
                <th className="py-2 pr-4 font-semibold">Cover gợi ý</th>
                <th className="py-2 pr-4 font-semibold">Spot</th>
                <th className="py-2 font-semibold">Pattern</th>
              </tr>
            </thead>
            <tbody>
              {ILLUSTRATION_SECTION_KITS.map((kit) => (
                <tr key={kit.slug} className="border-b border-line last:border-b-0">
                  <td className="py-2 pr-4 font-semibold text-ink">{kit.name}</td>
                  <td className="py-2 pr-4 text-muted">{kit.motif}</td>
                  <td className="py-2 pr-4 font-mono break-all text-muted">{kit.suggestedCover}</td>
                  <td className="py-2 pr-4 font-mono break-all text-muted">{kit.spot}</td>
                  <td className="py-2 font-mono break-all text-muted">{kit.pattern}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h4 className="mt-6 font-heading text-h4 text-ink">Giấy phép & luật dùng</h4>
        <dl className="mt-3 grid gap-3 font-sans text-caption md:grid-cols-2">
          <div>
            <dt className="text-label text-muted">Chủ sở hữu</dt>
            <dd className="text-ink">{ILLUSTRATION_LICENSE.holder}</dd>
          </div>
          <div>
            <dt className="text-label text-muted">Loại giấy phép</dt>
            <dd className="text-ink">{ILLUSTRATION_LICENSE.type}</dd>
          </div>
          <div className="md:col-span-2">
            <dt className="text-label text-muted">Mô tả</dt>
            <dd className="text-ink">{ILLUSTRATION_LICENSE.summary}</dd>
          </div>
          <div className="md:col-span-2">
            <dt className="text-label text-muted">Phạm vi sử dụng</dt>
            <dd className="text-ink">{ILLUSTRATION_LICENSE.allowed}</dd>
          </div>
        </dl>
        <ul className="mt-5 grid gap-3 md:grid-cols-2">
          {ILLUSTRATION_RULES.map((rule) => (
            <li
              key={rule.title}
              className="rounded-[var(--radius-sm)] border border-line bg-page p-3"
            >
              <p className="font-sans text-label text-ink">{rule.title}</p>
              <p className="mt-1 font-sans text-caption text-muted">{rule.detail}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
