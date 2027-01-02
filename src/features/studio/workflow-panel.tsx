"use client";

/**
 * Panel quy trình xuất bản trong trình soạn thảo Studio (P3-07) — client leaf.
 *
 * - Hiển thị trạng thái hiện tại, phản hồi biên tập gần nhất (từ audit log
 *   `post.request_changes`), điều kiện xuất bản bắt buộc và các thao tác
 *   workflow do server tính sẵn (`actions` kèm lý do khoá tiếng Việt).
 * - Lưu phiên bản thủ công + khôi phục phiên bản cũ qua Server Action
 *   `runStudioWorkflowAction`; khôi phục tạo bản ghi mới, không ghi đè lịch sử.
 * - Không import DB/session/Supabase; không tự tính ngày giờ ở client.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusBadge } from "@/components/studio/status-badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { PostStatus } from "@/features/auth/permissions";
import { StudioWorkflowActions } from "./workflow-action-controls";
import { runStudioWorkflowAction } from "./workflow-actions";
import { getWorkflowNotice } from "./workflow-model";
import {
  STUDIO_WORKFLOW_REVISION_NOTE_MAX,
  type StudioPostWorkflowData,
} from "./types";

export interface StudioWorkflowPanelProps {
  postId: string;
  postStatus: PostStatus;
  workflow: StudioPostWorkflowData;
}

export function StudioWorkflowPanel({
  postId,
  postStatus,
  workflow,
}: StudioWorkflowPanelProps) {
  const router = useRouter();
  const [revisionNote, setRevisionNote] = useState("");
  const [revisionPending, setRevisionPending] = useState<string | null>(null);
  const [revisionError, setRevisionError] = useState<string | null>(null);
  const [revisionFieldError, setRevisionFieldError] = useState<string | null>(null);
  const [revisionSuccess, setRevisionSuccess] = useState<string | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);

  const refreshOrRedirect = (result: { redirectTo?: string }) => {
    if (result.redirectTo) {
      window.location.assign(result.redirectTo);
      return;
    }
    router.refresh();
  };

  const resetRevisionMessages = () => {
    setRevisionError(null);
    setRevisionFieldError(null);
    setRevisionSuccess(null);
  };

  const saveRevision = async () => {
    if (revisionPending) return;
    resetRevisionMessages();
    setRevisionPending("save");
    try {
      const trimmed = revisionNote.trim();
      const result = await runStudioWorkflowAction({
        postId,
        action: "save_revision",
        ...(trimmed ? { note: trimmed } : {}),
      });
      if (result.ok) {
        setRevisionNote("");
        setRevisionSuccess(getWorkflowNotice("save_revision"));
        router.refresh();
      } else {
        setRevisionError(result.message ?? "Chưa lưu được phiên bản. Bạn thử lại nhé.");
        setRevisionFieldError(result.fieldErrors?.note ?? null);
      }
    } catch {
      setRevisionError("Mất kết nối tới máy chủ. Phiên bản chưa được lưu — bạn thử lại nhé.");
    } finally {
      setRevisionPending(null);
    }
  };

  const restoreRevision = async (revisionId: string) => {
    if (revisionPending) return;
    resetRevisionMessages();
    setRevisionPending(revisionId);
    try {
      const result = await runStudioWorkflowAction({
        postId,
        action: "restore_revision",
        revisionId,
      });
      if (result.ok) {
        setConfirmRestoreId(null);
        setRevisionSuccess(getWorkflowNotice("restore_revision"));
        router.refresh();
      } else {
        setRevisionError(result.message ?? "Chưa khôi phục được phiên bản. Bạn thử lại nhé.");
      }
    } catch {
      setRevisionError("Mất kết nối tới máy chủ. Phiên bản chưa được khôi phục — bạn thử lại nhé.");
    } finally {
      setRevisionPending(null);
    }
  };

  const revisionsBusy = revisionPending !== null;

  return (
    <section className="studio-workflow" aria-labelledby="studio-workflow-title">
      <header className="studio-workflow__header">
        <div>
          <p className="studio-workflow__kicker">Quy trình nội dung</p>
          <h2 id="studio-workflow-title" className="studio-workflow__title">
            Xuất bản &amp; phiên bản
          </h2>
        </div>
        <StatusBadge status={postStatus} />
      </header>

      {workflow.feedback ? (
        <div className="studio-workflow-feedback-box" role="note" aria-label="Phản hồi biên tập">
          <h3 className="studio-workflow-subheading">Phản hồi biên tập gần nhất</h3>
          <p className="studio-workflow-feedback-box__note">{workflow.feedback.note}</p>
          <p className="studio-workflow-meta">
            {workflow.feedback.actorName ?? "Biên tập viên"}
            {" · "}
            <time dateTime={workflow.feedback.createdAtIso}>{workflow.feedback.createdAtLabel}</time>
          </p>
        </div>
      ) : null}
      {!workflow.feedbackOk ? (
        <p role="status" className="studio-workflow-notice">
          Chưa tải được phản hồi biên tập từ máy chủ. Bạn thử tải lại trang sau ít phút.
        </p>
      ) : null}

      {!workflow.ok ? (
        <p role="status" className="studio-workflow-notice">
          Chưa tải được trạng thái quy trình xuất bản. Bạn thử tải lại trang sau ít phút.
        </p>
      ) : (
        <>
          <div
            className="studio-workflow-readiness"
            data-ready={workflow.publishReady ? "true" : "false"}
          >
            {workflow.publishReady ? (
              <p>Đã đạt đủ các mục bắt buộc để xuất bản hoặc lên lịch.</p>
            ) : workflow.blockingLabels.length > 0 ? (
              <>
                <p>Còn {workflow.blockingLabels.length} mục bắt buộc chưa đạt trước khi xuất bản:</p>
                <ul className="studio-workflow-readiness__list">
                  {workflow.blockingLabels.map((label) => (
                    <li key={label}>{label}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p>Bài chưa đạt đủ điều kiện bắt buộc để xuất bản.</p>
            )}
          </div>

          <StudioWorkflowActions
            postId={postId}
            options={workflow.actions}
            defaultScheduledForLocal={workflow.scheduledForLocal}
            onSuccess={refreshOrRedirect}
          />
        </>
      )}

      <details className="studio-workflow-revisions">
        <summary className="studio-workflow-revisions__summary">
          <span className="studio-workflow-subheading">Phiên bản &amp; lịch sử</span>
          <span className="studio-workflow-meta">
            {workflow.revisionsOk
              ? `${workflow.revisions.length} phiên bản gần nhất`
              : "Chưa tải được lịch sử"}
          </span>
        </summary>
        <div className="studio-workflow-revisions__body">
        {workflow.canSaveRevision ? (
          <div className="studio-workflow-save">
            <Textarea
              label="Ghi chú phiên bản (tùy chọn)"
              value={revisionNote}
              rows={2}
              maxLength={STUDIO_WORKFLOW_REVISION_NOTE_MAX}
              disabled={revisionsBusy}
              error={revisionFieldError ?? undefined}
              hint={`Lưu một bản chụp nội dung hiện tại để xem lại/khôi phục sau. Tối đa ${STUDIO_WORKFLOW_REVISION_NOTE_MAX} ký tự; để trống sẽ ghi “Lưu phiên bản”.`}
              onChange={(event) => setRevisionNote(event.target.value)}
            />
            <div className="studio-workflow-save__actions">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={revisionPending === "save"}
                loadingLabel="Đang lưu phiên bản…"
                disabled={revisionsBusy}
                onClick={() => void saveRevision()}
              >
                Lưu phiên bản
              </Button>
            </div>
          </div>
        ) : null}

        <div className="studio-workflow-revision-feedback" aria-live="polite">
          {revisionSuccess ? (
            <p role="status" className="studio-workflow-success">
              {revisionSuccess}
            </p>
          ) : null}
          {revisionError ? (
            <p role="alert" className="studio-workflow-error">
              {revisionError}
            </p>
          ) : null}
        </div>

        {!workflow.revisionsOk ? (
          <p role="status" className="studio-workflow-notice">
            Chưa tải được lịch sử phiên bản từ máy chủ. Bạn thử tải lại trang sau ít phút.
          </p>
        ) : workflow.revisions.length === 0 ? (
          <p className="studio-workflow-empty">
            Chưa có phiên bản nào được lưu. Gửi duyệt, yêu cầu chỉnh sửa, xuất bản hoặc lưu trữ bài sẽ tự
            tạo phiên bản; bạn cũng có thể bấm “Lưu phiên bản”.
          </p>
        ) : (
          <ol className="studio-workflow-revisions__list">
            {workflow.revisions.map((revision) => {
              const confirming = confirmRestoreId === revision.id;
              const restoring = revisionPending === revision.id;
              return (
                <li key={revision.id} className="studio-workflow-revision">
                  <div className="studio-workflow-revision__body">
                    <p className="studio-workflow-revision__title">{revision.title}</p>
                    <p className="studio-workflow-meta">
                      <span className="studio-workflow-revision__note">{revision.changeNote}</span>
                      {revision.isAuto ? (
                        <span className="studio-workflow-revision__tag">Tự động</span>
                      ) : (
                        <span className="studio-workflow-revision__tag">Thủ công</span>
                      )}
                      {revision.editorName ? ` · ${revision.editorName}` : ""}
                      {" · "}
                      <time dateTime={revision.createdAtIso}>{revision.createdAtLabel}</time>
                      {revision.wordCount > 0 ? ` · ${revision.wordCount} từ` : ""}
                    </p>
                  </div>
                  {workflow.canRestoreRevision ? (
                    confirming ? (
                      <div
                        className="studio-workflow-revision__confirm"
                        role="group"
                        aria-label="Xác nhận khôi phục phiên bản"
                      >
                        <p>Khôi phục sẽ thay nội dung hiện tại bằng phiên bản này (lịch sử được giữ nguyên).</p>
                        <div className="studio-workflow-revision__actions">
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            loading={restoring}
                            loadingLabel="Đang khôi phục…"
                            disabled={revisionsBusy}
                            onClick={() => void restoreRevision(revision.id)}
                          >
                            Xác nhận khôi phục
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={revisionsBusy}
                            onClick={() => setConfirmRestoreId(null)}
                          >
                            Huỷ
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={revisionsBusy}
                        onClick={() => {
                          resetRevisionMessages();
                          setConfirmRestoreId(revision.id);
                        }}
                      >
                        Khôi phục
                      </Button>
                    )
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
        </div>
      </details>
    </section>
  );
}
