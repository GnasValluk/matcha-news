"use client";

/**
 * Form gửi đơn xin cộng tác (P3-08) — client leaf nhỏ.
 * Gọi Server Action `submitContributorApplicationAction`; server kiểm lại phiên,
 * quyền, cờ `contributions.mode`, Zod và rate limit. Có ô honeypot ẩn để chặn bot.
 */
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { submitContributorApplicationAction } from "./actions";
import {
  APPLICATION_MESSAGE_MAX,
  APPLICATION_MESSAGE_MIN,
  APPLICATION_SAMPLE_URLS_INPUT_MAX,
  APPLICATION_SAMPLE_URLS_MAX,
  CONTRIBUTOR_APPLICATION_INITIAL_STATE,
} from "./types";

const ALERT_CLASS =
  "rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-sunk px-4 py-3 font-sans text-caption font-medium text-ink";

const SUCCESS_CLASS =
  "rounded-[var(--radius-sm)] border border-line bg-matcha-soft px-4 py-3 font-sans text-caption font-medium text-ink";

export function ContributorApplicationForm() {
  const [state, formAction, pending] = useActionState(
    submitContributorApplicationAction,
    CONTRIBUTOR_APPLICATION_INITIAL_STATE,
  );
  const formError = state.status === "error" ? state.message : undefined;
  const successMessage = state.status === "success" ? state.message : undefined;

  return (
    <form action={formAction} noValidate aria-busy={pending} className="space-y-5">
      {formError ? (
        <p role="alert" className={ALERT_CLASS}>
          {formError}
        </p>
      ) : null}
      {successMessage ? (
        <p role="status" aria-live="polite" className={SUCCESS_CLASS}>
          {successMessage}
        </p>
      ) : null}

      <Textarea
        label="Giới thiệu về bạn và ý tưởng gửi bài"
        name="message"
        required
        rows={7}
        maxLength={APPLICATION_MESSAGE_MAX}
        autoComplete="off"
        placeholder="Bạn là ai, đang viết về chủ đề gì, muốn gửi Matcha @ News bài gì?"
        hint={`Tối thiểu ${APPLICATION_MESSAGE_MIN}, tối đa ${APPLICATION_MESSAGE_MAX} ký tự. Càng cụ thể càng dễ duyệt.`}
        error={state.fieldErrors?.message}
      />

      <Textarea
        label="Liên kết bài mẫu (không bắt buộc)"
        name="sampleUrls"
        rows={4}
        maxLength={APPLICATION_SAMPLE_URLS_INPUT_MAX}
        autoComplete="off"
        spellCheck={false}
        placeholder={"https://vidu.vn/bai-viet-cua-ban\nhttps://vidu.vn/bai-viet-khac"}
        hint={`Mỗi dòng một liên kết http(s), tối đa ${APPLICATION_SAMPLE_URLS_MAX} liên kết.`}
        error={state.fieldErrors?.sampleUrls}
      />

      <div className="hidden" aria-hidden="true">
        <label htmlFor="contributor-website">Website (để trống)</label>
        <input
          id="contributor-website"
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" loading={pending} loadingLabel="Đang gửi đơn…">
          Gửi đơn xin cộng tác
        </Button>
        <p className="font-sans text-caption text-muted">
          Gửi đơn không tự động cấp quyền viết bài; biên tập viên sẽ xem xét và phản hồi qua email.
        </p>
      </div>
    </form>
  );
}
