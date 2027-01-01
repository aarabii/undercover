import * as React from "react";
import { cn, cva } from "@/lib/utils";

export type Tone = "paper" | "canvas" | "sky" | "amber" | "blank";

const panelVariants = cva("text-ink", {
  variants: {
    level: {
      panel: "glass-panel p-4 sm:p-6",
      inset: "glass-inset p-4",
    },
    tone: {
      paper: "",
      canvas: "tone-canvas",
      sky: "tone-sky",
      amber: "tone-amber",
      blank: "tone-blank",
    },
  },
  defaultVariants: { level: "panel", tone: "paper" },
});

export interface PanelProps extends React.HTMLAttributes<HTMLElement> {
  as?: "div" | "section" | "li";
  /** A panel lies on the page, an inset lies on a panel. */
  level?: "panel" | "inset";
  tone?: Tone;
}

/** A sheet of glass. Every box on the site is one of these. */
export function Panel({ as: Tag = "div", level, tone, className, ...props }: PanelProps) {
  return <Tag className={panelVariants({ level, tone, className })} {...props} />;
}

export interface PanelHeaderProps {
  title: React.ReactNode;
  icon?: React.ReactNode;
  /** A button or two, on the right. */
  action?: React.ReactNode;
  /** For screens that move focus here when the focused control goes away. */
  headingRef?: React.Ref<HTMLHeadingElement>;
  className?: string;
}

/** The name of a panel, over a line. */
export function PanelHeader({ title, icon, action, headingRef, className }: PanelHeaderProps) {
  return (
    <div className={cn("flex min-h-10 flex-wrap items-center justify-between gap-2 border-b-thin border-ink pb-2", className)}>
      <h2 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="type-heading flex items-center gap-2">
        {icon}
        {title}
      </h2>
      {action}
    </div>
  );
}
