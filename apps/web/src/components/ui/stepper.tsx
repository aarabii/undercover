import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  step?: number;
  /** Short sentence shown when the value cannot go lower, or higher. */
  minReason?: string;
  maxReason?: string;
  disabled?: boolean;
  className?: string;
  /** data-testid for the bare number. */
  valueTestId?: string;
}

export function Stepper({ label, value, min, max, onChange, step = 1, minReason, maxReason, disabled, className, valueTestId }: StepperProps) {
  const id = React.useId();
  const atMin = value <= min;
  const atMax = value >= max;
  const reason = [atMin && minReason, atMax && maxReason].filter(Boolean).join(" ");

  // aria-disabled, not disabled: a keyboard user who reaches the limit keeps focus on the button.
  const stuck = (end: boolean) => Boolean(disabled || end);
  const buttonProps = (end: boolean, next: number) => ({
    type: "button" as const,
    variant: "outline" as const,
    size: "icon" as const,
    "aria-disabled": stuck(end),
    "aria-describedby": end && reason ? `${id}-reason` : undefined,
    // pointer-events stay on so a tap on a dead button does not fall through to what is behind it.
    className: "aria-disabled:pointer-events-auto aria-disabled:cursor-not-allowed aria-disabled:translate-x-0 aria-disabled:translate-y-0",
    onClick: () => !stuck(end) && onChange(Math.min(max, Math.max(min, next))),
  });

  return (
    <div role="group" aria-labelledby={`${id}-label`} className={cn("flex flex-col gap-1", className)}>
      <div className="flex items-center justify-between gap-3">
        <span id={`${id}-label`} className="min-w-0 text-sm font-bold text-ink">
          {label}
        </span>
        <div className="flex shrink-0 items-center gap-2">
          <Button {...buttonProps(atMin, value - step)} aria-label={`Decrease ${label}`}>
            <Minus aria-hidden="true" className="size-4" />
          </Button>
          <output aria-live="polite" aria-atomic="true" className="min-w-8 text-center font-mono text-lg font-black tabular-nums text-ink">
            <span className="sr-only">{label}: </span>
            <span data-testid={valueTestId}>{value}</span>
          </output>
          <Button {...buttonProps(atMax, value + step)} aria-label={`Increase ${label}`}>
            <Plus aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>
      <p id={`${id}-reason`} aria-live="polite" className="text-xs font-medium text-ink-muted empty:hidden">
        {reason}
      </p>
    </div>
  );
}
