import * as React from "react";
import { cva, type VariantProps } from "@/lib/utils";

const badgeVariants = cva(
  "type-label inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-tight border-thin border-ink px-2",
  {
    variants: {
      variant: {
        amber: "bg-amber-base",
        sky: "bg-sky-base",
        paper: "bg-paper",
        blank: "border-dashed bg-paper",
        ink: "bg-ink text-paper",
      },
    },
    defaultVariants: { variant: "paper" },
  }
);

export type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>;

/** A span, so a badge is valid inside buttons, headings and paragraphs. */
export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={badgeVariants({ variant, className })} {...props} />;
}
