"use client";

/**
 * Thao tác trên một ảnh trong thư viện media (P3-05) — client lá.
 *
 * - Sửa `alt`/`caption`/`credit` qua Server Action; lỗi theo từng ô do Zod trả về.
 * - Lưu trữ là xoá mềm: hỏi xác nhận trong khối, server tự tra tham chiếu thật
 *   và chuyển sang tab Đã lưu trữ kèm thông báo (không xoá cứng ảnh đang dùng).
 */
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { IconArchive } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { archiveStudioMediaAction, updateStudioMediaAction } from "./media-actions";
import {
  STUDIO_MEDIA_ACTION_INITIAL_STATE,
  STUDIO_MEDIA_ALT_MAX,
  STUDIO_MEDIA_CAPTION_MAX,
  STUDIO_MEDIA_CREDIT_MAX,
  type StudioMediaItem,
} from "./types";

const ALERT_CLASS =
  "rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-sunk px-3 py-2 font-sans text-caption font-medium text-ink";
const SUCCESS_CLASS =
  "rounded-[var(--radius-sm)] border border-line bg-matcha-soft px-3 py-2 font-sans text-caption font-medium text-ink";
const MUTED_CLASS = "font-sans text-caption text-muted";

export interface MediaItemActionsProps {
  item: Pick<StudioMediaItem, "id" | "altText" | "caption" | "credit" | "status">;
}

export function MediaItemActions({ item }: MediaItemActionsProps) {
  const [updateState, updateAction, updatePending] = useActionState(
    updateStudioMediaAction,
    STUDIO_MEDIA_ACTION_INITIAL_STATE,
  );
  const [archiveState, archiveAction, archivePending] = useActionState(
    archiveStudioMediaAction,
    STUDIO_MEDIA_ACTION_INITIAL_STATE,
  );
  const [confirmingArchive, setConfirmingArchive] = useState(false);

  const fieldErrors = updateState.status === "error" ? updateState.fieldErrors : undefined;

  return (
    <div className="studio-media-actions">
      <form action={updateAction} className="grid gap-3" noValidate aria-busy={updatePending}>
        <input type="hidden" name="mediaId" value={item.id} />
        <Input
          name="altText"
          label="Mô tả ảnh (alt)"
          defaultValue={item.altText}
          maxLength={STUDIO_MEDIA_ALT_MAX}
          autoComplete="off"
          error={fieldErrors?.altText}
          hint="Để trống chỉ chấp nhận khi ảnh được đánh dấu trang trí lúc chèn bài."
        />
        <Textarea
          name="caption"
          label="Chú thích ảnh"
          defaultValue={item.caption}
          rows={2}
          maxLength={STUDIO_MEDIA_CAPTION_MAX}
          error={fieldErrors?.caption}
        />
        <Input
          name="credit"
          label="Nguồn ảnh"
          defaultValue={item.credit}
          maxLength={STUDIO_MEDIA_CREDIT_MAX}
          autoComplete="off"
          error={fieldErrors?.credit}
        />

        {updateState.status === "error" ? (
          <p role="alert" className={ALERT_CLASS}>
            {updateState.message}
          </p>
        ) : null}
        {updateState.status === "success" ? (
          <p role="status" className={SUCCESS_CLASS}>
            {updateState.message}
          </p>
        ) : null}

        <div>
          <Button type="submit" size="sm" loading={updatePending} loadingLabel="Đang lưu mô tả…">
            Lưu mô tả
          </Button>
        </div>
      </form>

      {item.status === "active" ? (
        <div className="studio-media-actions__archive">
          {archiveState.status === "error" ? (
            <p role="alert" className={ALERT_CLASS}>
              {archiveState.message}
            </p>
          ) : null}

          {confirmingArchive ? (
            <div className="grid gap-2">
              <p className={MUTED_CLASS}>
                Ảnh sẽ được ẩn khỏi thư viện chọn ảnh và chuyển sang mục “Đã lưu trữ”. Ảnh đang
                dùng ở bài viết, chuyên mục hay hồ sơ sẽ không bị xoá cứng; ảnh không còn tham
                chiếu sẽ được dọn hẳn sau 30 ngày.
              </p>
              <form
                action={archiveAction}
                className="flex flex-wrap gap-2"
                aria-busy={archivePending}
              >
                <input type="hidden" name="mediaId" value={item.id} />
                <Button
                  type="submit"
                  variant="danger"
                  size="sm"
                  leadingIcon={<IconArchive size={18} />}
                  loading={archivePending}
                  loadingLabel="Đang lưu trữ ảnh…"
                >
                  Xác nhận lưu trữ
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={archivePending}
                  onClick={() => setConfirmingArchive(false)}
                >
                  Huỷ
                </Button>
              </form>
            </div>
          ) : (
            <Button
              type="button"
              variant="danger"
              size="sm"
              leadingIcon={<IconArchive size={18} />}
              onClick={() => setConfirmingArchive(true)}
            >
              Lưu trữ ảnh
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}
