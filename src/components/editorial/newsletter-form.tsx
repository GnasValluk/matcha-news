"use client";

import Image from "next/image";
import { useId, useState, type FormEvent } from "react";
import { cn } from "@/components/ui/cn";
import { IconArrowRight } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { MASCOT_ASSETS, MASCOT_DIMENSIONS, MASCOT_SCENES } from "@/lib/mascot";

export interface NewsletterPayload {
  email: string;
  consent: boolean;
}

export interface NewsletterSubmitResult {
  ok: boolean;
  message?: string;
}

export interface NewsletterFormProps {
  title?: string;
  description?: string;
  submitLabel?: string;
  headingLevel?: "h2" | "h3";
  /** Cho phép truyền Server Action hoặc mock trong /lab; mặc định POST /api/newsletter. */
  onSubmit?: (
    payload: NewsletterPayload,
  ) => Promise<NewsletterSubmitResult> | NewsletterSubmitResult;
  className?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LETTER_SCENE = MASCOT_SCENES.find((scene) => scene.id === "letter-newsletter");

async function defaultSubmit(payload: NewsletterPayload): Promise<NewsletterSubmitResult> {
  try {
    const response = await fetch("/api/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    let serverMessage: string | undefined;
    try {
      const data = (await response.json()) as { error?: { message?: string } };
      serverMessage = typeof data?.error?.message === "string" ? data.error.message : undefined;
    } catch {
      // Body không phải JSON — dùng thông báo mặc định bên dưới.
    }
    if (!response.ok) {
      return {
        ok: false,
        message:
          response.status === 429
            ? "Bạn thao tác hơi nhanh — thử lại sau ít phút nhé."
            : (serverMessage ?? "Chưa gửi được đăng ký. Bạn thử lại sau ít phút nhé."),
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại nhé.",
    };
  }
}

/**
 * Lá thư giấy đăng ký bản tin: email + checkbox đồng ý, validate phía client,
 * gửi API (double opt-in — chưa gửi bản tin cho tới khi bấm xác nhận trong email),
 * trạng thái thành công có Matchi ôm phong thư. Không tự bật popup.
 */
export function NewsletterForm({
  title = "Một lá thư ủ chậm mỗi tuần",
  description = "Tổng hợp bài đáng đọc, một ghi chú nhỏ bên lề và điều đang được nhắc nhiều — gửi vào sáng Chủ nhật. Không spam, huỷ nhận bằng một cú nhấp.",
  submitLabel = "Nhận thư matcha",
  headingLevel = "h3",
  onSubmit,
  className,
}: NewsletterFormProps) {
  const uid = useId();
  const Title = headingLevel;
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [consentError, setConsentError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle");
  const submitting = status === "submitting";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const trimmed = email.trim();
    const nextEmailError = !trimmed
      ? "Bạn nhập email giúp mình nhé."
      : !EMAIL_PATTERN.test(trimmed)
        ? "Email chưa đúng định dạng — ví dụ ban@vidu.vn."
        : undefined;
    const nextConsentError = consent ? undefined : "Cần đồng ý nhận bản tin để đăng ký.";
    setEmailError(nextEmailError);
    setConsentError(nextConsentError);
    setFormError(undefined);
    if (nextEmailError || nextConsentError) return;
    if (honeypot.trim() !== "") {
      setStatus("success");
      return;
    }
    setStatus("submitting");
    try {
      const result = await (onSubmit ?? defaultSubmit)({ email: trimmed, consent: true });
      if (result.ok) {
        setStatus("success");
        return;
      }
      setFormError(result.message ?? "Chưa gửi được đăng ký. Bạn thử lại sau ít phút nhé.");
    } catch {
      setFormError("Có lỗi bất ngờ khi gửi đăng ký. Bạn thử lại sau nhé.");
    }
    setStatus("idle");
  }

  if (status === "success") {
    return (
      <section
        role="status"
        aria-live="polite"
        aria-labelledby={`${uid}-success-title`}
        className={cn(
          "rounded-[var(--radius-md)] border border-line bg-sheet p-6 shadow-[var(--shadow-paper)] md:p-8",
          className,
        )}
      >
        <div className="flex flex-col items-center gap-5 text-center md:flex-row md:text-left">
          <Image
            src={MASCOT_ASSETS.sceneLetterNewsletter}
            alt={LETTER_SCENE?.alt ?? "Matchi ôm phong thư xác nhận bản tin"}
            width={MASCOT_DIMENSIONS.scene.width}
            height={MASCOT_DIMENSIONS.scene.height}
            unoptimized
            className="h-auto w-44 shrink-0 sm:w-52"
          />
          <div className="min-w-0">
            <p className="font-sans text-label text-hojicha uppercase">
              Bản tin · Đã gửi thư xác nhận
            </p>
            <Title id={`${uid}-success-title`} className="mt-1.5 font-heading text-h3 text-ink">
              Thư xác nhận đã lên đường!
            </Title>
            <p className="mt-2 font-prose text-body text-muted">
              Bọn mình vừa gửi email tới{" "}
              <span className="font-medium break-all text-ink">{email.trim()}</span>. Mở thư và bấm
              liên kết xác nhận để hoàn tất đăng ký (double opt-in) — chưa xác nhận thì chưa nhận
              bản tin nhé.
            </p>
            <p className="mt-2 font-sans text-caption text-muted">
              Không thấy thư? Kiểm tra hộp thư quảng cáo hoặc thử lại sau vài phút.
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="mt-4"
              onClick={() => {
                setStatus("idle");
                setEmail("");
                setConsent(false);
                setHoneypot("");
                setEmailError(undefined);
                setConsentError(undefined);
                setFormError(undefined);
              }}
            >
              Đăng ký email khác
            </Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby={`${uid}-title`}
      className={cn(
        "relative rounded-[var(--radius-md)] border border-line bg-sheet p-5 pt-6 shadow-[var(--shadow-paper)] md:p-8 md:pt-9",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="washi-tape washi-tape--hojicha washi-tape--short washi-tape--tilt-right absolute -top-2.5 right-6"
      />
      <p className="font-sans text-label text-hojicha uppercase">Bản tin · Thư từ quán</p>
      <Title id={`${uid}-title`} className="mt-1.5 max-w-lg font-heading text-h3 text-ink">
        {title}
      </Title>
      <p className="mt-2 max-w-xl font-prose text-body text-muted">{description}</p>

      <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
        <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
          <label htmlFor={`${uid}-website`}>Website</label>
          <input
            id={`${uid}-website`}
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(event) => setHoneypot(event.target.value)}
          />
        </div>

        <Input
          label="Email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="ban@vidu.vn"
          value={email}
          required
          disabled={submitting}
          error={emailError}
          hint="Chỉ dùng để gửi bản tin và xác nhận đăng ký."
          onChange={(event) => {
            setEmail(event.target.value);
            if (emailError) setEmailError(undefined);
            if (formError) setFormError(undefined);
          }}
        />

        <Checkbox
          label="Tôi đồng ý nhận bản tin qua email và hiểu có thể huỷ nhận bất cứ lúc nào."
          checked={consent}
          disabled={submitting}
          error={consentError}
          onCheckedChange={(checked) => {
            setConsent(checked === true);
            if (consentError) setConsentError(undefined);
          }}
        />

        {formError ? (
          <p
            role="alert"
            className="rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-sunk px-3 py-2 font-sans text-caption font-medium text-[var(--color-danger)]"
          >
            {formError}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            loading={submitting}
            loadingLabel="Đang gửi đăng ký…"
            trailingIcon={<IconArrowRight size={18} />}
          >
            {submitLabel}
          </Button>
          <p className="font-sans text-caption text-muted">
            Double opt-in · không spam · huỷ dễ dàng
          </p>
        </div>
      </form>
    </section>
  );
}
