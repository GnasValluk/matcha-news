"use client";

import { useId, type ReactNode } from "react";
import { cn } from "./cn";

export interface FieldControlOptions {
  id?: string;
  hint?: string;
  error?: string;
}

export interface FieldControlIds {
  controlId: string;
  hintId?: string;
  errorId?: string;
  describedBy?: string;
  /** Các id cho cụm radio/checkbox (nhãn + mô tả). */
  labelId: string;
}

/** Sinh id ổn định cho control + mô tả + lỗi để nối label/aria-describedby. */
export function useFieldControl({ id, hint, error }: FieldControlOptions): FieldControlIds {
  const generated = useId();
  const controlId = id ?? generated;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return { controlId, hintId, errorId, describedBy, labelId: `${controlId}-label` };
}

/** Lớp chung cho input/textarea/select: nền giấy, viền 1px, focus ring toàn cục. */
export const FIELD_CONTROL_CLASS =
  "w-full rounded-[var(--radius-sm)] border border-line bg-sheet px-3.5 font-sans text-ui text-ink transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] placeholder:text-muted hover:border-ink disabled:cursor-not-allowed disabled:bg-sunk disabled:opacity-60 aria-[invalid=true]:border-[var(--color-danger)]";

export function FieldLabel({
  htmlFor,
  required,
  children,
  className,
}: {
  htmlFor?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn("mb-1.5 block font-sans text-label text-ink uppercase", className)}
    >
      {children}
      {required ? (
        <>
          <span aria-hidden="true" className="ml-0.5 text-[var(--color-danger)]">
            *
          </span>
          <span className="sr-only"> (bắt buộc)</span>
        </>
      ) : null}
    </label>
  );
}

export function FieldMessages({
  hint,
  hintId,
  error,
  errorId,
}: {
  hint?: string;
  hintId?: string;
  error?: string;
  errorId?: string;
}) {
  if (!hint && !error) return null;
  return (
    <>
      {hint ? (
        <p id={hintId} className="mt-1.5 font-sans text-caption text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          className="mt-1.5 font-sans text-caption font-medium text-[var(--color-danger)]"
        >
          {error}
        </p>
      ) : null}
    </>
  );
}
