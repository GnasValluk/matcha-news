"use client";

import type { ComponentPropsWithRef } from "react";
import { cn } from "./cn";
import { FIELD_CONTROL_CLASS, FieldLabel, FieldMessages, useFieldControl } from "./field";

export interface TextareaProps extends ComponentPropsWithRef<"textarea"> {
  label: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

/** Ô nhập nhiều dòng — cùng quy ước label/lỗi với Input. */
export function Textarea({
  id,
  label,
  hint,
  error,
  required,
  disabled,
  rows = 4,
  className,
  containerClassName,
  ...props
}: TextareaProps) {
  const field = useFieldControl({ id, hint, error });
  return (
    <div className={cn("w-full", containerClassName)}>
      <FieldLabel htmlFor={field.controlId} required={required}>
        {label}
      </FieldLabel>
      <textarea
        id={field.controlId}
        rows={rows}
        required={required}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={field.describedBy}
        className={cn(
          FIELD_CONTROL_CLASS,
          "min-h-28 resize-y py-2.5 leading-[var(--leading-ui)]",
          className,
        )}
        {...props}
      />
      <FieldMessages hint={hint} hintId={field.hintId} error={error} errorId={field.errorId} />
    </div>
  );
}
