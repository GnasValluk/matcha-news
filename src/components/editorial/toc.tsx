"use client";

import { useEffect, useState } from "react";
import { cn } from "@/components/ui/cn";
import { IconChevronDown } from "@/components/ui/icons";
import type { TocEntry } from "@/lib/editor/types";

export interface TocProps {
  entries: readonly TocEntry[];
  label?: string;
  className?: string;
  /** Lọc biến thể hiển thị khi trang cần đặt accordion mobile và nav desktop ở hai vị trí khác nhau. */
  variant?: "all" | "mobile" | "desktop";
}

function TocItems({ entries, activeId }: { entries: readonly TocEntry[]; activeId: string }) {
  return (
    <ol className="space-y-0.5">
      {entries.map((entry) => (
        <li key={entry.id}>
          <a
            href={`#${entry.id}`}
            aria-current={activeId === entry.id ? "location" : undefined}
            className={cn("toc-link", entry.level >= 3 && "toc-link--sub")}
          >
            {entry.text}
          </a>
        </li>
      ))}
    </ol>
  );
}

/**
 * Mục lục bài viết: sticky bên phải trên desktop, accordion (details) trên mobile.
 * Active section theo IntersectionObserver; không có entry thì không render gì.
 */
export function Toc({ entries, label = "Mục lục", className, variant = "all" }: TocProps) {
  const [activeId, setActiveId] = useState(entries[0]?.id ?? "");

  useEffect(() => {
    const headings = entries
      .map((entry) => document.getElementById(entry.id))
      .filter((element): element is HTMLElement => Boolean(element));
    if (headings.length === 0 || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (observed) => {
        const visible = observed
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const first = visible[0]?.target.id;
        if (first) setActiveId(first);
      },
      { rootMargin: "-12% 0px -72% 0px", threshold: 0 },
    );
    for (const heading of headings) observer.observe(heading);
    return () => observer.disconnect();
  }, [entries]);

  if (entries.length === 0) return null;

  const showMobile = variant !== "desktop";
  const showDesktop = variant !== "mobile";

  return (
    <aside className={cn("min-w-0", className)}>
      {showMobile ? (
        <details className="rounded-[var(--radius-sm)] border border-line bg-sheet px-4 py-1.5 lg:hidden">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-sans text-label text-ink uppercase [&::-webkit-details-marker]:hidden">
            {label}
            <IconChevronDown size={18} aria-hidden="true" className="text-muted" />
          </summary>
          <nav aria-label={label} className="pt-1 pb-3">
            <TocItems entries={entries} activeId={activeId} />
          </nav>
        </details>
      ) : null}

      {showDesktop ? (
        <nav aria-label={label} className="sticky top-28 hidden lg:block">
          <p className="font-sans text-label text-hojicha uppercase">{label}</p>
          <div className="mt-3 border-l border-line">
            <TocItems entries={entries} activeId={activeId} />
          </div>
        </nav>
      ) : null}
    </aside>
  );
}
