import { cn } from "@/lib/utils";

/** The hat on its amber tile. */
export function BrandMark({ alt = "" }: { alt?: string }) {
  return (
    <span className="block size-10 shrink-0 rounded-base border-thick border-ink bg-amber-base shadow-brutal-sm">
      <img src="/favicon.svg" alt={alt} className="size-full" />
    </span>
  );
}

interface BrandLogoProps {
  showTagline?: boolean;
  /** Narrow phones keep the mark and drop the words, which would run under the header's buttons. */
  shrinks?: boolean;
}

export default function BrandLogo({ showTagline = true, shrinks = false }: BrandLogoProps) {
  return (
    <span className="flex items-center gap-2 select-none">
      <BrandMark />
      <span className={cn("flex flex-col text-left", shrinks && "max-2xs:sr-only")}>
        <span className="type-heading">UNDERCOVER</span>
        {showTagline && (
          <span className={cn("type-label text-ink-muted", shrinks && "max-xs:hidden")}>Social Deduction</span>
        )}
      </span>
    </span>
  );
}
