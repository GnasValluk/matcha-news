"use client";

/**
 * Nút duyệt / từ chối một đơn cộng tác (P3-08) — client leaf nhỏ.
 * Xác nhận trong cùng thẻ, gọi Server Action rồi `router.refresh()` để cập
 * nhật danh sách. Quyền đã được server tính sẵn và vẫn kiểm tra lại khi chạy.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { reviewContributorApplicationAction } from "./actions";
import {
  APPLICATION_REVIEW_NOTE_MAX,
  type StudioApplicationReviewAction,
} from "./types";

export interface ApplicationReviewControlsProps {
  applicationId: string;
  applicantName: string;
  canApprove: boolean;
  canReject: boolean;
  approveBlockedReason: string | null;
}

export function ApplicationReviewControls({
  applicationId,
  applicantName,
  canApprove,
  canReject,
  approveBlockedReason,
}: ApplicationReviewControlsProps) {
  const router = useRouter();
  const [panel, setPanel] = useState<StudioApplicationReviewAction | null>(null);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<StudioApplicationReviewAction | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | undefined>(undefined);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const resetFeedback = () => {
    setErrorMessage(null);
    setNoteError(undefined);
    setSuccessMessage(null);
  };

  const openPanel = (action: StudioApplicationReviewAction) => {
    resetFeedback();
    setNote("");
    setPanel((current) => (current === action ? null : action));
  };

  const submit = async (action: StudioApplicationReviewAction) => {
    if (pending) return;
    if (action === "reject" && note.trim().length < 3) {
      setNoteError("Vui lòng ghi rõ lý do từ chối (ít nhất 3 ký tự).");
      return;
    }
    resetFeedback();
    setPending(action);
    try {
      const payload: Record<string, unknown> = { applicationId, action };
      if (note.trim() !== "") payload.note = note.trim();
      const result = await reviewContributorApplicationAction(payload);
      if (result.ok) {
        setPanel(null);
        setNote("");
        setSuccessMessage(
          action === "approve"
            ? `Đã duyệt đơn của ${applicantName} — tài khoản được nâng lên Cộng tác viên (nếu đang là Độc giả).`
            : `Đã từ chối đơn của ${applicantName}.`,
        );
        router.refresh();
      } else {
        setErrorMessage(result.message ?? "Chưa xử lý được đơn. Bạn thử lại nhé.");
        setNoteError(result.fieldErrors?.note);
      }
    } catch {
      setErrorMessage("Mất kết nối tới máy chủ. Thao tác chưa được thực hiện — bạn thử lại nhé.");
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="studio-contributor-actions">
      <div className="studio-contributor-actions__buttons">
        <Button
          type="button"
          size="sm"
          variant="primary"
          disabled={!canApprove || pending !== null}
          onClick={() => openPanel("approve")}
          aria-expanded={panel === "approve"}
        >
          Duyệt đơn
        </Button>
        {canReject ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={pending !== null}
            onClick={() => openPanel("reject")}
            aria-expanded={panel === "reject"}
          >
            Từ chối
          </Button>
        ) : null}
      </div>

      {!canApprove && approveBlockedReason ? (
        <p className="studio-contributor-actions__reason">{approveBlockedReason}</p>
      ) : null}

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

      {panel ? (
        <div className="studio-contributor-panel">
          <Textarea
            label={
              panel === "approve"
                ? "Lời nhắn kèm khi duyệt (không bắt buộc)"
                : "Lý do từ chối (bắt buộc)"
            }
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            maxLength={APPLICATION_REVIEW_NOTE_MAX}
            error={noteError}
            hint={
              panel === "approve"
                ? "Ghi chú này được lưu vào audit và gửi kèm email thông báo (nếu đã cấu hình)."
                : "Ứng viên sẽ nhận được lý do này qua email để biết cần cải thiện điều gì."
            }
            autoComplete="off"
          />
          <p className="studio-contributor-panel__confirm">
            {panel === "approve"
              ? `Xác nhận duyệt đơn của ${applicantName}? Nếu tài khoản đang là Độc giả, hệ thống sẽ nâng lên Cộng tác viên ngay.`
              : `Xác nhận từ chối đơn của ${applicantName}? Ứng viên có thể gửi đơn mới sau đó.`}
          </p>
          <div className="studio-contributor-panel__actions">
            <Button
              type="button"
              size="sm"
              variant={panel === "approve" ? "primary" : "danger"}
              loading={pending === panel}
              loadingLabel={panel === "approve" ? "Đang duyệt…" : "Đang từ chối…"}
              onClick={() => void submit(panel)}
            >
              {panel === "approve" ? "Xác nhận duyệt" : "Xác nhận từ chối"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={pending !== null}
              onClick={() => setPanel(null)}
            >
              Huỷ
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
