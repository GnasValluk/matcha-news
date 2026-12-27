"use client";

/**
 * Form tạo bản nháp bài viết (P3-03) — client lá gọi Server Action bằng
 * `useActionState`. Không tự xử lý quyền hay slug ở client; mọi kiểm tra
 * quyền/validate/ghi dữ liệu đều ở Server Action + Zod phía server.
 */
import NextLink from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createStudioPostAction } from "./post-actions";
import {
  STUDIO_NEW_POST_DEK_MAX,
  STUDIO_NEW_POST_INITIAL_STATE,
  STUDIO_NEW_POST_SLUG_MAX,
  STUDIO_NEW_POST_TITLE_MAX,
  STUDIO_NEW_POST_TITLE_MIN,
  STUDIO_POSTS_PATH,
  type StudioCategoryOption,
} from "./types";

const ALERT_CLASS =
  "rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-sunk px-4 py-3 font-sans text-caption font-medium text-ink";

export interface NewPostFormProps {
  categories: readonly StudioCategoryOption[];
}

export function NewPostForm({ categories }: NewPostFormProps) {
  const [state, formAction, pending] = useActionState(
    createStudioPostAction,
    STUDIO_NEW_POST_INITIAL_STATE,
  );
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [dek, setDek] = useState("");

  const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;
  const formError = state.status === "error" ? state.message : undefined;
  const categoryOptions = categories.map((category) => ({
    value: category.id,
    label: category.name,
  }));

  return (
    <form action={formAction} className="mt-5 space-y-5" noValidate aria-busy={pending}>
      {formError ? (
        <p role="alert" className={ALERT_CLASS}>
          {formError}
        </p>
      ) : null}

      <Input
        id="studio-new-post-title"
        name="title"
        label="Tiêu đề"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        required
        minLength={STUDIO_NEW_POST_TITLE_MIN}
        maxLength={STUDIO_NEW_POST_TITLE_MAX}
        autoComplete="off"
        placeholder="Ví dụ: Trà sữa và mùa đông ở Hà Nội"
        hint={`Từ ${STUDIO_NEW_POST_TITLE_MIN} đến ${STUDIO_NEW_POST_TITLE_MAX} ký tự. Tiêu đề hiển thị trên trang bài viết và danh sách bài.`}
        error={fieldErrors?.title}
      />

      <Input
        id="studio-new-post-slug"
        name="slug"
        label="Slug (không bắt buộc)"
        value={slug}
        onChange={(event) => setSlug(event.target.value)}
        maxLength={STUDIO_NEW_POST_SLUG_MAX}
        autoComplete="off"
        spellCheck={false}
        placeholder="tra-sua-va-mua-dong"
        hint="Chỉ chữ thường, số và dấu gạch nối. Để trống để tự tạo từ tiêu đề."
        error={fieldErrors?.slug}
      />

      <Select
        id="studio-new-post-category"
        name="categoryId"
        label="Chuyên mục chính"
        value={categoryId}
        onChange={(event) => setCategoryId(event.target.value)}
        required
        placeholder="Chọn chuyên mục"
        options={categoryOptions}
        error={fieldErrors?.categoryId}
      />

      <Textarea
        id="studio-new-post-dek"
        name="dek"
        label="Mô tả ngắn (không bắt buộc)"
        value={dek}
        onChange={(event) => setDek(event.target.value)}
        rows={3}
        maxLength={STUDIO_NEW_POST_DEK_MAX}
        placeholder="Một hai câu tóm tắt nội dung bài."
        hint={`Tối đa ${STUDIO_NEW_POST_DEK_MAX} ký tự.`}
        error={fieldErrors?.dek}
      />

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button
          type="submit"
          size="lg"
          loading={pending}
          loadingLabel="Đang tạo bản nháp…"
          disabled={pending}
        >
          Tạo bản nháp
        </Button>
        <NextLink
          href={STUDIO_POSTS_PATH}
          className="inline-flex min-h-11 items-center rounded-[var(--radius-xs)] px-2 font-sans text-ui font-medium text-muted underline decoration-[1.5px] underline-offset-4 hover:text-ink"
        >
          Huỷ, về danh sách bài viết
        </NextLink>
      </div>
    </form>
  );
}
