import { cn } from "@/components/ui/cn";
import { IconExternal } from "@/components/ui/icons";
import type { ArticleSource } from "@/features/article/types";
import { formatDateShort, parseDateOrNull } from "@/lib/date";

export interface SourceListProps {
  sources: readonly ArticleSource[];
  title?: string;
  id?: string;
  className?: string;
}

/**
 * "Nguồn & đọc thêm": danh sách đánh số, link ngoài kèm icon và
 * rel="noopener noreferrer". Không render gì khi bài chưa có nguồn thật.
 */
export function SourceList({
  sources,
  title = "Nguồn & đọc thêm",
  id = "nguon-va-doc-them",
  className,
}: SourceListProps) {
  if (sources.length === 0) return null;
  return (
    <section aria-labelledby={id} className={cn("article-sources", className)}>
      <h2 id={id} className="font-heading text-h3 text-ink">
        {title}
      </h2>
      <ol className="mt-4 space-y-3">
        {sources.map((source, index) => {
          const accessed = source.accessedAt ? parseDateOrNull(source.accessedAt) : null;
          return (
            <li
              key={`${source.url}-${index}`}
              className="flex gap-3 border-b border-line pb-3 last:border-b-0 last:pb-0"
            >
              <span
                aria-hidden="true"
                className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-[var(--radius-xs)] bg-sunk font-sans text-caption font-semibold text-muted"
              >
                {index + 1}
              </span>
              <div className="min-w-0">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-baseline gap-1.5 font-sans text-ui font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
                >
                  <span className="break-words">{source.title}</span>
                  <IconExternal size={16} aria-hidden="true" className="translate-y-0.5" />
                  <span className="sr-only"> (mở tab mới)</span>
                </a>
                {source.publisher || accessed ? (
                  <p className="mt-1 font-sans text-caption text-muted">
                    {source.publisher ? <span>{source.publisher}</span> : null}
                    {source.publisher && accessed ? <span aria-hidden="true"> · </span> : null}
                    {accessed ? <span>Truy cập {formatDateShort(accessed)}</span> : null}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
