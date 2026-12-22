"use client";

import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "./cn";
import { FIELD_CONTROL_CLASS, FieldLabel, FieldMessages, useFieldControl } from "./field";

export interface InputProps extends Omit<ComponentPropsWithRef<"input">, "size"> {
  label: string;
  hint?: string;
  error?: string;
  /** Icon hoặc ký hiệu đặt trước (trang trí). */
  leading?: ReactNode;
  /** Icon hoặc đơn vị đặt sau (trang trí). */
  trailing?: ReactNode;
  containerClassName?: string;
}

/** Ô nhập một dòng — luôn có label hiển thị, lỗi nối bằng aria-describedby. */
export function Input({
  id,
  label,
  hint,
  error,
  leading,
  trailing,
  required,
  disabled,
  className,
  containerClassName,
  ...props
}: InputProps) {
  const field = useFieldControl({ id, hint, error });
  return (
    <div className={cn("w-full", containerClassName)}>
      <FieldLabel htmlFor={field.controlId} required={required}>
        {label}
      </FieldLabel>
      <div className="relative">
        {leading ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 inline-flex -translate-y-1/2 items-center text-muted"
          >
            {leading}
          </span>
        ) : null}
        <input
          id={field.controlId}
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={field.describedBy}
          className={cn(
            FIELD_CONTROL_CLASS,
            "min-h-11",
            Boolean(leading) && "pl-10",
            Boolean(trailing) && "pr-10",
            className,
          )}
          {...props}
        />
        {trailing ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-3 inline-flex -translate-y-1/2 items-center text-muted"
          >
            {trailing}
          </span>
        ) : null}
      </div>
      <FieldMessages hint={hint} hintId={field.hintId} error={error} errorId={field.errorId} />
    </div>
  );
}
