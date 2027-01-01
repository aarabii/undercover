import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ContainerProps {
  id?: string;
  children: ReactNode;
  className?: string;
}

/** The centred column that the header, the page and the footer share. */
export default function Container({ id, children, className }: ContainerProps) {
  return (
    <section id={id} className={cn("mx-auto w-full max-w-5xl px-4 sm:px-6", className)}>
      {children}
    </section>
  );
}
