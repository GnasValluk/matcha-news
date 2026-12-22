"use client";

import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { useId, type ComponentPropsWithRef } from "react";
import { cn } from "./cn";
import { FieldMessages, useFieldControl } from "./field";

export interface RadioGroupProps extends ComponentPropsWithRef<typeof RadioGroupPrimitive.Root> {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

/** Nhóm radio (Radix RadioGroup): điều hướng bằng phím mũi tên, vùng bấm ≥ 44px. */
export function RadioGroup({
  id,
  label,
  hint,
  error,
  className,
  containerClassName,
  children,
  ...props
}: RadioGroupProps) {
  const field = useFieldControl({ id, hint, error });
  return (
    <div className={cn("w-full", containerClassName)}>
      {label ? (
        <p id={field.labelId} className="mb-1.5 font-sans text-label text-ink uppercase">
          {label}
        </p>
      ) : null}
      <RadioGroupPrimitive.Root
        id={field.controlId}
        aria-labelledby={label ? field.labelId : props["aria-labelledby"]}
        aria-describedby={field.describedBy}
        className={cn("space-y-1", className)}
        {...props}
      >
        {children}
      </RadioGroupPrimitive.Root>
      <FieldMessages hint={hint} hintId={field.hintId} error={error} errorId={field.errorId} />
    </div>
  );
}

export interface RadioItemProps extends Omit<
  ComponentPropsWithRef<typeof RadioGroupPrimitive.Item>,
  "id" | "value" | "className"
> {
  value: string;
  label: string;
  description?: string;
  id?: string;
}

export function RadioItem({ id, value, label, description, disabled, ...props }: RadioItemProps) {
  const generated = useId();
  const itemId = id ?? generated;
  const descriptionId = description ? `${itemId}-description` : undefined;
  return (
    <div className="flex items-start gap-3">
      <RadioGroupPrimitive.Item
        id={itemId}
        value={value}
        disabled={disabled}
        aria-describedby={descriptionId}
        className="relative mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-ink bg-sheet transition-colors duration-[var(--duration-fast)] before:absolute before:-inset-3 before:content-[''] disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-matcha data-[state=checked]:bg-matcha"
        {...props}
      >
        <RadioGroupPrimitive.Indicator className="flex items-center justify-center">
          <span className="size-2 rounded-full bg-on-matcha" />
        </RadioGroupPrimitive.Indicator>
      </RadioGroupPrimitive.Item>
      <div className="min-w-0 flex-1">
        <label
          htmlFor={itemId}
          className={cn(
            "inline-flex min-h-6 cursor-pointer items-center font-sans text-ui text-ink",
            disabled && "cursor-not-allowed opacity-60",
          )}
        >
          {label}
        </label>
        {description ? (
          <p id={descriptionId} className="font-sans text-caption text-muted">
            {description}
          </p>
        ) : null}
      </div>
    </div>
  );
}
