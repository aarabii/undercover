import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const WIDTHS = ["hair", "thin", "thick"];

// tailwind-merge has to know our own names, or it takes text-title for a colour and drops text-ink.
const merge = extendTailwindMerge<"type-role" | "glass-level" | "glass-tone">({
  extend: {
    theme: {
      text: ["caption", "body", "title", "display"],
      radius: ["tight", "base"],
      shadow: ["brutal", "brutal-sm", "brutal-lg", "brutal-sky", "brutal-amber"],
      tracking: ["squeezed", "label", "code"],
    },
    classGroups: {
      z: [{ z: ["above", "bar", "header", "dialog", "notice"] }],
      "border-w": [{ border: WIDTHS }],
      "border-w-x": [{ "border-x": WIDTHS }],
      "border-w-y": [{ "border-y": WIDTHS }],
      "border-w-t": [{ "border-t": WIDTHS }],
      "border-w-r": [{ "border-r": WIDTHS }],
      "border-w-b": [{ "border-b": WIDTHS }],
      "border-w-l": [{ "border-l": WIDTHS }],
      "type-role": [{ type: ["display", "title", "heading", "label", "hint", "quip"] }],
      "glass-level": [{ glass: ["panel", "inset", "overlay"] }],
      "glass-tone": [{ tone: ["canvas", "sky", "amber", "blank"] }],
    },
  },
});

/** Joins class names. When two of them set the same thing, the last one wins. */
export function cn(...inputs: ClassValue[]) {
  return merge(clsx(inputs));
}

type Variants = Record<string, Record<string, ClassValue>>;
type Choice<V extends Variants> = { [K in keyof V]?: keyof V[K] | null };

export type VariantProps<T extends (...args: any) => any> = Parameters<T>[0];

/** A class list with options: `const box = cva("p-4", { variants, defaultVariants })`, then `box({ size })`. */
export function cva<V extends Variants>(
  base: ClassValue,
  { variants, defaultVariants = {} }: { variants: V; defaultVariants?: Choice<V> }
) {
  return (props: Choice<V> & { className?: ClassValue } = {}): string => {
    const picked = Object.keys(variants).map((name) => variants[name][(props[name] ?? defaultVariants[name]) as string]);
    return cn(base, picked, props.className);
  };
}
