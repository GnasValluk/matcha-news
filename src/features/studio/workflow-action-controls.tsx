"use client";

/**
 * Cụm nút thao tác workflow dùng chung cho panel trong editor và hàng đợi duyệt
 * (P3-07) — client leaf nhỏ, chỉ gọi Server Action `runStudioWorkflowAction`.
 *
 * - Nút bị khoá luôn kèm lý do tiếng Việt do server tính (`can()` + checklist);
 *   server vẫn kiểm tra lại toàn bộ quyền/trạng thái/điều kiện khi thực thi.
 * - `request_changes` mở ô phản hồi bắt buộc; `schedule` mở ô chọn giờ Việt Nam;
 *   `publish`/`unpublish`/`archive` hỏi xác nhận trong cùng thẻ (không dùng popup).
 * - Không import DB/session/Supabase, không tự tính ngày giờ ở client.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { runStudioWorkflowAction } from "./workflow-actions";
import { getWorkflowNotice } from "./workflow-model";
import {
  STUDIO_WORKFLOW_NOTE_MAX,
  type StudioWorkflowAction,
  type StudioWorkflowActionOption,
  type StudioWorkflowField,
  type StudioWorkflowResult,
  type StudioWorkflowTransitionAction,
} from "./types";

export type StudioWorkflowSuccess = Extract<StudioWorkflowResult, { ok: true }>;

export interface StudioWorkflowActionsProps {
  postId: string;
  options: readonly StudioWorkflowActionOption[];
  /** Giá trị ban đầu cho ô lên lịch (giờ Việt Nam `YYYY-MM-DDTHH:mm`). */
  defaultScheduledForLocal?: string;
  /** Hàng đợi duyệt: ẩn bớt hành động không áp dụng cho trạng thái hiện tại. */
  compact?: boolean;
  onSuccess?: (result: StudioWorkflowSuccess) => void;
}

const CONFIRM_HINTS: Partial<Record<StudioWorkflowTransitionAction, string>> = {
  publish: "Bài sẽ hiển thị công khai ngay sau khi xuất bản.",
  unpublish: "Bài sẽ bị gỡ khỏi trang công khai và quay về trạng thái Bản nháp.",
  archive: "Bài sẽ được ẩn khỏi quy trình và trang công khai; lịch sử phiên bản vẫn giữ.",
};

function buttonVariant(tone: StudioWorkflowActionOption["tone"]) {
  if (tone === "primary") return "primary" as const;
  if (tone === "danger") return "danger" as const;
  return "secondary" as const;
}

export function StudioWorkflowActions({
  postId,
  options,
  defaultScheduledForLocal = "",
  compact = false,
  onSuccess,
}: StudioWorkflowActionsProps) {
  const [expanded, setExpanded] = useState<StudioWorkflowTransitionAction | null>(null);
  const [pending, setPending] = useState<StudioWorkflowAction | null>(null);
  const [note, setNote] = useState("");
  const [scheduleLocal, setScheduleLocal] = useState(defaultScheduledForLocal);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<StudioWorkflowField, string>> | undefined
  >(undefined);
  const [blocking, setBlocking] = useState<readonly string[] | undefined>(undefined);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const visibleOptions = compact
    ? options.filter(
        (option) =>
          !option.disabled || !option.disabledReason.startsWith("Không áp dụng cho trạng thái"),
      )
    : options;

  const resetMessages = () => {
    setErrorMessage(null);
    setFieldErrors(undefined);
    setBlocking(undefined);
    setSuccessMessage(null);
  };

  const runAction = async (
    action: StudioWorkflowAction,
    extra: { note?: string; scheduledForLocal?: string } = {},
  ) => {
    if (pending) return;
    resetMessages();
    setPending(action);
    try {
      const payload: Record<string, unknown> = { postId, action };
      if (extra.note !== undefined && extra.note.trim() !== "") payload.note = extra.note;
      if (extra.scheduledForLocal !== undefined) {
        payload.scheduledForLocal = extra.scheduledForLocal;
      }
      const result = await runStudioWorkflowAction(payload);
      if (result.ok) {
        setExpanded(null);
        setNote("");
        setFieldErrors(undefined);
        setBlocking(undefined);
        setSuccessMessage(getWorkflowNotice(action));
        if (action === "schedule" && result.scheduledForLocal) {
          setScheduleLocal(result.scheduledForLocal);
        }
        onSuccess?.(result);
      } else {
        setErrorMessage(result.message ?? "Chưa thực hiện được thao tác. Bạn thử lại nhé.");
        setFieldErrors(result.fieldErrors);
        setBlocking(result.blocking);
      }
    } catch {
      setErrorMessage("Mất kết nối tới máy chủ. Thao tác chưa được thực hiện — bạn thử lại nhé.");
    } finally {
      setPending(null);
    }
  };

  const handleOptionClick = (option: StudioWorkflowActionOption) => {
    if (option.disabled || pending) return;
    resetMessages();
    if (!option.requiresNote && !option.requiresSchedule && !option.confirm) {
      void runAction(option.action);
      return;
    }
    setExpanded((current) => (current === option.action ? null : option.action));
  };

  const activeOption = expanded
    ? visibleOptions.find((option) => option.action === expanded && !option.disabled) ?? null
    : null;

  return (
    <div className="studio-workflow-actions" data-compact={compact ? "true" : undefined}>
      <ul className="studio-workflow-actions__list">
        {visibleOptions.map((option) => {
          const isPending = pending === option.action;
          const isExpanded = expanded === option.action;
          const optionId = `workflow-option-${option.action}`;
          return (
            <li
              key={option.action}
              className="studio-workflow-option"
              data-disabled={option.disabled ? "true" : undefined}
            >
              <div className="studio-workflow-option__row">
                <Button
                  type="button"
                  size="sm"
                  variant={buttonVariant(option.tone)}
                  disabled={option.disabled || (pending !== null && !isPending)}
                  loading={isPending}
                  loadingLabel="Đang xử lý…"
                  aria-describedby={option.disabled ? `${optionId}-reason` : undefined}
                  aria-expanded={isExpanded ? true : undefined}
                  onClick={() => handleOptionClick(option)}
                >
                  {option.label}
                </Button>
                {!compact ? (
                  <p className="studio-workflow-option__description">{option.description}</p>
                ) : null}
              </div>
              {option.disabled && option.disabledReason ? (
                <p id={`${optionId}-reason`} className="studio-workflow-option__reason">
                  {option.disabledReason}
                </p>
              ) : null}
              {isExpanded && activeOption ? (
                <div className="studio-workflow-option__panel">
                  {activeOption.requiresNote ? (
                    <Textarea
                      label="Phản hồi biên tập (bắt buộc)"
                      value={note}
                      rows={3}
                      maxLength={STUDIO_WORKFLOW_NOTE_MAX}
                      disabled={pending !== null}
                      error={fieldErrors?.note}
                      hint="Tác giả sẽ thấy phản hồi này trong trình soạn thảo và khi mở lại bài."
                      onChange={(event) => setNote(event.target.value)}
                    />
                  ) : null}
                  {activeOption.requiresSchedule ? (
                    <Input
                      label="Thời gian xuất bản (giờ Việt Nam)"
                      type="datetime-local"
                      value={scheduleLocal}
                      disabled={pending !== null}
                      error={fieldErrors?.scheduledForLocal}
                      hint="Thời gian phải ở tương lai, trong vòng 730 ngày tới. Bài sẽ tự đăng khi đến giờ."
                      onChange={(event) => setScheduleLocal(event.target.value)}
                    />
                  ) : null}
                  {activeOption.confirm && CONFIRM_HINTS[activeOption.action] ? (
                    <p className="studio-workflow-option__confirm">
                      {CONFIRM_HINTS[activeOption.action]}
                    </p>
                  ) : null}
                  <div className="studio-workflow-option__panel-actions">
                    <Button
                      type="button"
                      size="sm"
                      variant={buttonVariant(activeOption.tone)}
                      loading={pending === activeOption.action}
                      loadingLabel="Đang xử lý…"
                      disabled={pending !== null && pending !== activeOption.action}
                      onClick={() => {
                        if (activeOption.action === "request_changes") {
                          void runAction("request_changes", { note });
                        } else if (activeOption.action === "schedule") {
                          void runAction("schedule", { scheduledForLocal: scheduleLocal });
                        } else {
                          void runAction(activeOption.action);
                        }
                      }}
                    >
                      {activeOption.confirm
                        ? `Xác nhận ${activeOption.label.toLocaleLowerCase("vi-VN")}`
                        : activeOption.action === "schedule"
                          ? "Lên lịch xuất bản"
                          : "Gửi yêu cầu chỉnh sửa"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={pending !== null}
                      onClick={() => setExpanded(null)}
                    >
                      Huỷ
                    </Button>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="studio-workflow-feedback" aria-live="polite">
        {successMessage ? (
          <p role="status" className="studio-workflow-feedback__success">
            {successMessage}
          </p>
        ) : null}
        {errorMessage ? (
          <div role="alert" className="studio-workflow-feedback__error">
            <p>{errorMessage}</p>
            {blocking && blocking.length > 0 ? (
              <ul className="studio-workflow-feedback__blocking">
                {blocking.map((label) => (
                  <li key={label}>{label}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
