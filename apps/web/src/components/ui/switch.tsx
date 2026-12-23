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
        "flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-base py-1.5 text-left text-ink focus-visible:outline-solid focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-black disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
    >
      <span className="min-w-0">
        <span id={`${id}-label`} className="block text-sm font-bold">
          {label}
        </span>
        {description && (
          <span id={`${id}-help`} className="block text-xs font-medium text-ink-muted">
            {description}
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-black px-0.5 shadow-brutal-sm",
          checked ? "bg-lime-base" : "bg-canvas-fade"
        )}
      >
        <span
          className={cn(
            "size-5 rounded-full border-2 border-black transition-transform",
            checked ? "translate-x-5 bg-ink" : "translate-x-0 bg-paper"
          )}
        />
      </span>
    </button>
  );
}
