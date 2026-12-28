"use client";

/**
 * Khối tải ảnh lên thư viện media (P3-05) — client lá.
 *
 * - Kiểm nhanh tên/dung lượng/Content-Type ở client cho phản hồi tức thì; server
 *   (Route Handler `/api/studio/media/upload`) luôn kiểm lại magic bytes, kích
 *   thước thật và quyền trước khi tối ưu/upload.
 * - Không dùng Supabase client ở trình duyệt: gửi `multipart/form-data` lên
 *   Route Handler same-origin, cookie phiên HTTP-only tự gửi kèm.
 */
import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { IconUpload } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { validateSelectedMediaFile } from "./media-model";
import {
  STUDIO_MEDIA_ALLOWED_ACCEPT,
  STUDIO_MEDIA_ALT_MAX,
  STUDIO_MEDIA_CAPTION_MAX,
  STUDIO_MEDIA_CREDIT_MAX,
  STUDIO_MEDIA_UPLOAD_PATH,
} from "./types";

const ALERT_CLASS =
  "rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-sunk px-4 py-3 font-sans text-caption font-medium text-ink";
const SUCCESS_CLASS =
  "rounded-[var(--radius-sm)] border border-line bg-matcha-soft px-4 py-3 font-sans text-caption font-medium text-ink";

const FALLBACK_ERROR = "Chưa tải được ảnh lên. Bạn thử lại sau ít phút nhé.";

function extractErrorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const error = (body as { error?: unknown }).error;
  if (error && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim() !== "") return message;
  }
  return fallback;
}

function isOkBody(body: unknown): boolean {
  return Boolean(body && typeof body === "object" && (body as { ok?: unknown }).ok === true);
}

export function MediaUploadPanel() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setSuccess(null);
    setSubmitError(null);
    if (!file) {
      setSelectedName(null);
      setClientError(null);
      return;
    }
    setSelectedName(file.name);
    setClientError(
      validateSelectedMediaFile({ name: file.name, size: file.size, type: file.type }),
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const fileField = form.elements.namedItem("file");
    const file = fileField instanceof HTMLInputElement ? (fileField.files?.[0] ?? null) : null;
    if (!file) {
      setClientError("Chưa chọn ảnh để tải lên.");
      return;
    }
    const quickError = validateSelectedMediaFile({
      name: file.name,
      size: file.size,
      type: file.type,
    });
    if (quickError) {
      setClientError(quickError);
      return;
    }

    const body = new FormData(form);
    body.set("file", file);

    setPending(true);
    setClientError(null);
    setSubmitError(null);
    setSuccess(null);
    try {
      const response = await fetch(STUDIO_MEDIA_UPLOAD_PATH, {
        method: "POST",
        body,
        headers: { Accept: "application/json" },
      });
      let parsed: unknown = null;
      try {
        parsed = await response.json();
      } catch {
        parsed = null;
      }
      if (!response.ok || !isOkBody(parsed)) {
        const fallback =
          response.status === 413
            ? "Ảnh vượt quá giới hạn 8MB. Hãy nén hoặc chọn ảnh nhỏ hơn."
            : response.status === 401 || response.status === 403
              ? "Phiên đăng nhập không đủ quyền tải ảnh lên. Hãy đăng nhập lại rồi thử lại."
              : FALLBACK_ERROR;
        setSubmitError(extractErrorMessage(parsed, fallback));
        return;
      }
      setSuccess(
        "Đã tải ảnh lên và tối ưu sang WebP. Ảnh mới nằm đầu thư viện, sẵn sàng để chèn vào bài viết.",
      );
      setSelectedName(null);
      setClientError(null);
      form.reset();
      router.refresh();
    } catch {
      setSubmitError("Không kết nối được máy chủ. Bạn kiểm tra mạng rồi thử lại nhé.");
    } finally {
      setPending(false);
    }
  };

  return (
    <section
      className="studio-media-upload"
      aria-labelledby="studio-media-upload-title"
    >
      <div>
        <h2 id="studio-media-upload-title" className="font-heading text-h3 text-ink">
          Tải ảnh mới lên thư viện
        </h2>
        <p className="mt-1 max-w-[68ch] font-sans text-caption text-muted">
          Ảnh được tự xoay theo EXIF, thu về tối đa 2400px mỗi chiều (không phóng to) và
          chuyển sang WebP chất lượng 82 để trang tải nhanh. Không nhận SVG, tệp thực thi,
          ảnh động nhiều khung hình hoặc ảnh quá 8MB / 6000px mỗi chiều.
        </p>
      </div>

      <form
        ref={formRef}
        className="studio-media-upload__form"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={pending}
      >
        <Input
          label="Chọn ảnh"
          name="file"
          type="file"
          accept={STUDIO_MEDIA_ALLOWED_ACCEPT}
          onChange={handleFileChange}
          disabled={pending}
          hint="PNG, JPEG, WebP, AVIF hoặc GIF tĩnh — tối đa 8MB, mỗi chiều tối đa 6000px."
        />
        <Input
          label="Mô tả ảnh (alt, tuỳ chọn)"
          name="altText"
          maxLength={STUDIO_MEDIA_ALT_MAX}
          autoComplete="off"
          disabled={pending}
          placeholder="Ví dụ: Ly trà xanh nóng bên cửa sổ buổi sáng"
          hint="Bắt buộc khi chèn vào bài viết, trừ ảnh chỉ để trang trí. Có thể sửa lại sau trong thư viện."
        />
        <Input
          label="Chú thích ảnh (tuỳ chọn)"
          name="caption"
          maxLength={STUDIO_MEDIA_CAPTION_MAX}
          autoComplete="off"
          disabled={pending}
          placeholder="Một câu chú thích ngắn hiển thị dưới ảnh"
        />
        <Input
          label="Nguồn ảnh (tuỳ chọn)"
          name="credit"
          maxLength={STUDIO_MEDIA_CREDIT_MAX}
          autoComplete="off"
          disabled={pending}
          placeholder="Ví dụ: Ảnh: Tác giả / Giấy phép"
          hint="Ghi nguồn và giấy phép nếu ảnh không do tòa soạn tự tạo."
        />

        {selectedName && !clientError ? (
          <p className="font-sans text-caption text-muted">Đã chọn: {selectedName}</p>
        ) : null}
        {clientError ? (
          <p role="alert" className={ALERT_CLASS}>
            {clientError}
          </p>
        ) : null}
        {submitError ? (
          <p role="alert" className={ALERT_CLASS}>
            {submitError}
          </p>
        ) : null}
        {success ? (
          <p role="status" className={SUCCESS_CLASS}>
            {success}
          </p>
        ) : null}

        <div>
          <Button
            type="submit"
            leadingIcon={<IconUpload size={18} />}
            loading={pending}
            loadingLabel="Đang tải ảnh lên…"
            disabled={pending || selectedName === null || clientError !== null}
          >
            Tải ảnh lên
          </Button>
        </div>
      </form>
    </section>
  );
}
