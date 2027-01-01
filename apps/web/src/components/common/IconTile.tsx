import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface IconTileProps {
  children: ReactNode;
  /** A background, like bg-sky-base. */
  fill?: string;
  size?: "sm" | "md" | "lg";
}

const SIZES = { sm: "size-8 border-thin", md: "size-12 border-thin", lg: "size-16 border-thick" };

/** A framed square for an icon or a number. */
export default function IconTile({ children, fill = "bg-amber-base", size = "md" }: IconTileProps) {
  return (
    <span
      className={cn(
        "type-heading flex shrink-0 items-center justify-center rounded-base border-ink shadow-brutal-sm",
        SIZES[size],
        fill
      )}
    >
      {children}
    </span>
  );
}
