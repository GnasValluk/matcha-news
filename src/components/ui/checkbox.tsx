"use client";

import { Checkbox as CheckboxPrimitive } from "radix-ui";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "./cn";
import { FieldMessages, useFieldControl } from "./field";
import { IconCheck } from "./icons";

export interface CheckboxProps extends Omit<
  ComponentPropsWithRef<typeof CheckboxPrimitive.Root>,
  "id" | "className"
> {
  id?: string;
  label: ReactNode;
  description?: string;
  error?: string;
  containerClassName?: string;
}

/**
 * Ô chọn một mục (Radix Checkbox): vùng bấm ≥ 44px nhờ vùng đệm quanh hộp 20px,
 * có trạng thái checked/indeterminate/disabled/error.
 */
export function Checkbox({
  id,
  label,
  description,
  error,
  required,
  disabled,
  containerClassName,
  ...props
}: CheckboxProps) {
  const field = useFieldControl({ id, hint: description, error });
  return (
    <div className={cn("w-full", containerClassName)}>
      <div className="flex items-start gap-3">
        <CheckboxPrimitive.Root
          id={field.controlId}
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={field.describedBy}
          className={cn(
            "relative mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-[var(--radius-xs)] border-[1.5px] border-ink bg-sheet text-on-matcha transition-colors duration-[var(--duration-fast)] before:absolute before:-inset-3 before:content-[''] disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-matcha data-[state=checked]:bg-matcha data-[state=indeterminate]:border-matcha data-[state=indeterminate]:bg-matcha",
            error && "border-[var(--color-danger)]",
          )}
          {...props}
        >
          <CheckboxPrimitive.Indicator className="flex items-center justify-center">
            <IconCheck size={14} />
          </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
        <div className="min-w-0 flex-1">
          <label
            htmlFor={field.controlId}
            className={cn(
              "inline-flex min-h-6 cursor-pointer items-center font-sans text-ui text-ink",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            {label}
            {required ? (
              <>
                <span aria-hidden="true" className="ml-0.5 text-[var(--color-danger)]">
                  *
                </span>
                <span className="sr-only"> (bắt buộc)</span>
              </>
            ) : null}
          </label>
          <FieldMessages
            hint={description}
            hintId={field.hintId}
            error={error}
            errorId={field.errorId}
          />
        </div>
      </div>
    </div>
  );
}
