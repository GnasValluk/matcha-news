/**
 * View trạng thái "đang hoàn thiện" cho các mục điều hướng Studio thuộc phase
 * sau (P3-02). Server component thuần, một `<h1>`, không bịa chức năng đã có.
 */
import NextLink from "next/link";
import { IconArrowRight } from "@/components/ui/icons";
import type { StudioSectionDefinition, StudioViewer } from "./types";

export interface StudioPlaceholderViewProps {
  section: StudioSectionDefinition;
  viewer: StudioViewer;
}

export function StudioPlaceholderView({ section, viewer }: StudioPlaceholderViewProps) {
  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-[var(--container)] px-4 py-6 md:px-8 md:py-8"
    >
      <header className="border-b border-line pb-5">
        <p className="font-sans text-label text-hojicha uppercase">Matcha @ News · Studio</p>
        <h1 className="mt-1.5 font-heading text-h1 text-ink">{section.label}</h1>
        <p className="mt-2 max-w-[68ch] font-sans text-ui text-muted">{section.description}</p>
      </header>

      <section
        aria-labelledby="studio-placeholder-heading"
        className="mt-6 max-w-2xl rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:p-6"
      >
        <p className="inline-flex items-center rounded-[var(--radius-xs)] border border-[var(--color-on-note-muted)] bg-[var(--color-note-surface)] px-2 py-1 font-sans text-label text-[var(--color-on-note)] uppercase">
          Đang hoàn thiện
          {section.plannedPhase ? (
            <span className="ml-1.5 font-mono text-caption normal-case">
              {section.plannedPhase}
            </span>
          ) : null}
        </p>
        <h2 id="studio-placeholder-heading" className="mt-3 font-heading text-h3 text-ink">
          Mục này sẽ sớm có đủ công cụ
        </h2>
        <p className="mt-2 max-w-[64ch] font-sans text-ui text-muted">{section.placeholderNote}</p>
        <p className="mt-3 font-sans text-caption text-muted">
          Bạn đang xem với vai trò <strong className="font-semibold text-ink">{viewer.roleLabel}</strong>
          . Quyền vào mục này đã được kiểm tra ở server bằng ma trận phân quyền, không dựa vào
          việc ẩn/hiện menu.
        </p>
        <div className="mt-4">
          <NextLink
            href="/studio"
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-sm)] border-[1.5px] border-ink bg-sheet px-4 font-sans text-ui font-semibold text-ink hover:bg-sunk"
          >
            <IconArrowRight size={18} aria-hidden="true" />
            Về Tổng quan Studio
          </NextLink>
        </div>
      </section>
    </main>
  );
}
