import * as React from "react";
import { cn } from "@/lib/utils";

/** Shared with the one <select>. */
export const FIELD =
  "h-12 w-full rounded-base border-thick border-ink bg-paper px-4 text-body font-bold text-ink shadow-brutal-sm";

/** Body size is also the smallest iPhones show without zooming in on the field. */
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        FIELD,
        "placeholder:font-normal placeholder:text-ink-muted aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";
