import * as React from "react";
import { cn } from "@/lib/utils";

export interface SegmentedControlProps<T extends string | number> {
  /** Names the group for screen readers; show a visible heading yourself if the options need one. */
  label: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export function SegmentedControl<T extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled,
  className,
}: SegmentedControlProps<T>) {
  const selected = options.findIndex((option) => option.value === value);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const radios = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
    const from = radios.indexOf(event.target as HTMLButtonElement);
    if (from < 0) return;

    let to: number;
    if (event.key in STEP) to = (from + STEP[event.key] + options.length) % options.length;
    else if (event.key === "Home") to = 0;
    else if (event.key === "End") to = options.length - 1;
    else return;

    event.preventDefault();
    radios[to].focus();
    if (options[to].value !== value) onChange(options[to].value);
  };

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={handleKeyDown} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((option, index) => {
        const checked = index === selected;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            // Only one option is in the tab order; arrows move between them.
            tabIndex={index === Math.max(selected, 0) ? 0 : -1}
            disabled={disabled}
            onClick={() => !checked && onChange(option.value)}
            className={cn(
              "min-h-12 min-w-12 flex-auto cursor-pointer rounded-base border-thin border-ink px-2 text-caption font-bold text-ink disabled:cursor-not-allowed disabled:opacity-50",
              // The chosen one sits pressed in, so it does not rely on colour alone
              checked ? "translate-x-px translate-y-px bg-sky-tint" : "bg-paper shadow-brutal-sm hover:bg-canvas-fade"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
