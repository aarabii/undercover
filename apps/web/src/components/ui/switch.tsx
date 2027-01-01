import * as React from "react";
import { cn } from "@/lib/utils";

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  /** One line of plain help under the label. */
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function Switch({ checked, onCheckedChange, label, description, disabled, className }: SwitchProps) {
  const id = React.useId();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-label`}
      aria-describedby={description ? `${id}-help` : undefined}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "flex min-h-12 w-full cursor-pointer items-center justify-between gap-4 rounded-base py-2 text-left text-ink disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
    >
      <span className="min-w-0">
        <span id={`${id}-label`} className="block font-bold">
          {label}
        </span>
        {description && (
          <span id={`${id}-help`} className="type-hint block">
            {description}
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "flex h-8 w-14 shrink-0 items-center justify-center rounded-full border-thin border-ink shadow-brutal-sm transition-colors",
          checked ? "bg-sky-base" : "bg-canvas-fade"
        )}
      >
        <span
          className={cn(
            "size-6 rounded-full border-thin border-ink transition-transform",
            checked ? "translate-x-1/2 bg-ink" : "-translate-x-1/2 bg-paper"
          )}
        />
      </span>
    </button>
  );
}
