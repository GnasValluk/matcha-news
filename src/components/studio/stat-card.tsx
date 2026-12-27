import { cn } from "@/components/ui/cn";
import type { StudioStat, StudioStatTone } from "@/features/studio/types";
import { StudioIcon } from "./studio-icon";

const STAT_TONE_CLASS: Readonly<Record<StudioStatTone, string>> = {
  neutral: "bg-sunk text-ink",
  attention: "bg-[var(--color-note-surface)] text-[var(--color-on-note)]",
  positive: "bg-matcha-soft text-matcha",
};

/** Số liệu `null` (chưa tải được) hiển thị "—", không bao giờ đoán số. */
export function formatStatValue(value: number | null): string {
  if (value === null) return "—";
  return new Intl.NumberFormat("vi-VN").format(value);
}

export interface StatCardProps {
  stat: StudioStat;
}

/**
 * Thẻ số liệu trong `<dl>`: trả về `<div>` chứa `<dt>` + `<dd>` (HTML5 hợp lệ).
 * Icon trang trí `aria-hidden`; nhãn và giá trị đều là chữ đọc được.
 */
export function StatCard({ stat }: StatCardProps) {
  return (
    <div className="rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)]">
      <div className="flex items-start justify-between gap-3">
        <dt className="font-sans text-label text-muted uppercase">{stat.label}</dt>
        <span
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)]",
            STAT_TONE_CLASS[stat.tone],
          )}
          aria-hidden="true"
        >
          <StudioIcon name={stat.icon} size={20} />
        </span>
      </div>
      <dd className="mt-2 font-heading text-h2 text-ink">{formatStatValue(stat.value)}</dd>
      <dd className="mt-1 font-sans text-caption text-muted">{stat.hint}</dd>
    </div>
  );
}
