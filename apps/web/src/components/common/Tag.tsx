import type { ReactNode } from "react";
import type { Role } from "@game/types";
import { ROLES } from "@/lib/roles";
import { cn } from "@/lib/utils";

/** A word or two in a small frame. Smaller than a Badge, so it fits under a face. */
export function Tag({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-tight border-hair border-ink px-1 text-caption font-bold text-ink",
        className
      )}
    >
      {children}
    </span>
  );
}

/** A role's name in its colour. */
export function RoleTag({ role, className }: { role: Role; className?: string }) {
  return <Tag className={cn(ROLES[role].fill, className)}>{ROLES[role].label}</Tag>;
}
