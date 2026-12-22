"use client";

import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "./cn";
import { FIELD_CONTROL_CLASS, FieldLabel, FieldMessages, useFieldControl } from "./field";
import { IconChevronDown } from "./icons";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<ComponentPropsWithRef<"select">, "children"> {
  label: string;
  hint?: string;
  error?: string;
  /** Danh sách option; có thể truyền children `<option>` thay thế. */
  options?: readonly SelectOption[];
  placeholder?: string;
  children?: ReactNode;
  containerClassName?: string;
}

/**
 * Select gốc của trình duyệt (bàn phím + mobile native sẵn có), chỉ phủ lớp giấy
 * và mũi tên bằng icon token. Dùng kèm Field để label/lỗi luôn hiển thị.
 */
export function Select({
  id,
  label,
  hint,
  error,
  options,
  placeholder,
  required,
  disabled,
  className,
  containerClassName,
  children,
  ...props
}: SelectProps) {
  const field = useFieldControl({ id, hint, error });
  return (
    <div className={cn("w-full", containerClassName)}>
      <FieldLabel htmlFor={field.controlId} required={required}>
        {label}
      </FieldLabel>
      <div className="relative">
        <select
          id={field.controlId}
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={field.describedBy}
          className={cn(FIELD_CONTROL_CLASS, "min-h-11 appearance-none pr-10", className)}
          {...props}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options?.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
          {children}
        </select>
        <IconChevronDown
          size={18}
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
        />
      </div>
      <FieldMessages hint={hint} hintId={field.hintId} error={error} errorId={field.errorId} />
    </div>
  );
}
