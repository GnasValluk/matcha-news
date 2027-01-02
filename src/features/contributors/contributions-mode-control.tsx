"use client";

/**
 * Điều khiển cờ `contributions.mode` (P3-08) — client leaf nhỏ, chỉ admin thấy.
 * Lưu qua Server Action (server kiểm lại `site:configure`); trang `/cong-tac`
 * đọc cờ từ DB mỗi request nên đổi có hiệu lực ngay, không cần deploy.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { updateContributionsModeAction } from "./actions";
import {
  CONTRIBUTIONS_MODE_DESCRIPTIONS,
  CONTRIBUTIONS_MODE_LABELS,
  CONTRIBUTIONS_MODE_VALUES,
  type ContributionsMode,
} from "./types";

export interface ContributionsModeControlProps {
  currentMode: ContributionsMode;
  modeOk: boolean;
}

export function ContributionsModeControl({ currentMode, modeOk }: ContributionsModeControlProps) {
  const router = useRouter();
  const [selected, setSelected] = useState<ContributionsMode>(currentMode);
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const save = async () => {
    if (pending) return;
    setPending(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const result = await updateContributionsModeAction({ mode: selected });
      if (result.ok) {
        setSuccessMessage(
          `Đã chuyển sang chế độ “${CONTRIBUTIONS_MODE_LABELS[result.mode]}”. Trang /cong-tac áp dụng ngay.`,
        );
        router.refresh();
      } else {
        setErrorMessage(result.message ?? "Chưa lưu được chế độ. Bạn thử lại nhé.");
      }
    } catch {
      setErrorMessage("Mất kết nối tới máy chủ. Chế độ chưa đổi — bạn thử lại nhé.");
    } finally {
      setPending(false);
    }
  };

  return (
    <section
      aria-labelledby="contributor-mode-heading"
      className="studio-contributor-mode rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)] md:p-5"
    >
      <p className="font-sans text-label text-hojicha uppercase">Feature flag · không cần deploy</p>
      <h2 id="contributor-mode-heading" className="mt-1.5 font-heading text-h3 text-ink">
        Chế độ nhận cộng tác
      </h2>
      <p className="mt-1.5 max-w-[68ch] font-sans text-caption text-muted">
        Đổi chế độ ảnh hưởng trang công khai <code>/cong-tac</code> ngay ở request kế tiếp. Đơn đã
        gửi trước đó vẫn được giữ nguyên.
      </p>

      {!modeOk ? (
        <p role="status" className="mt-3 font-sans text-caption text-[var(--color-danger)]">
          Chưa đọc được cấu hình hiện tại từ cơ sở dữ liệu. Hãy tải lại trang trước khi đổi chế độ.
        </p>
      ) : null}

      <fieldset className="studio-contributor-mode__options" disabled={pending}>
        <legend className="sr-only">Chọn chế độ nhận cộng tác</legend>
        {CONTRIBUTIONS_MODE_VALUES.map((mode) => {
          const inputId = `contributions-mode-${mode}`;
          const active = selected === mode;
          return (
            <label
              key={mode}
              htmlFor={inputId}
              className="studio-contributor-mode__option"
              data-active={active ? "true" : undefined}
            >
              <input
                id={inputId}
                type="radio"
                name="contributions-mode"
                value={mode}
                checked={active}
                onChange={() => {
                  setSelected(mode);
                  setSuccessMessage(null);
                  setErrorMessage(null);
                }}
              />
              <span className="min-w-0">
                <span className="block font-sans text-ui font-semibold text-ink">
                  {CONTRIBUTIONS_MODE_LABELS[mode]}
                  {mode === currentMode ? (
                    <span className="studio-contributor-mode__current"> · đang bật</span>
                  ) : null}
                </span>
                <span className="mt-0.5 block font-sans text-caption text-muted">
                  {CONTRIBUTIONS_MODE_DESCRIPTIONS[mode]}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          size="sm"
          loading={pending}
          loadingLabel="Đang lưu…"
          disabled={!modeOk || selected === currentMode}
          onClick={() => void save()}
        >
          Lưu chế độ
        </Button>
        {successMessage ? (
          <p role="status" className="studio-contributor-feedback studio-contributor-feedback--success">
            {successMessage}
          </p>
        ) : null}
        {errorMessage ? (
          <p role="alert" className="studio-contributor-feedback studio-contributor-feedback--error">
            {errorMessage}
          </p>
        ) : null}
      </div>
    </section>
  );
}
