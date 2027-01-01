import * as React from "react";
import { pinBar } from "@/lib/pinnedBars";
import { cn } from "@/lib/utils";

// Pinch zoom also shrinks the visual viewport, so multiply by the scale before comparing.
function useKeyboardOpen(bar: React.RefObject<HTMLDivElement | null>) {
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const covered = window.innerHeight - viewport.height * viewport.scale;
      // Never hide the bar that holds the field being typed in.
      setOpen(covered > 150 && !bar.current?.contains(document.activeElement));
    };
    update();
    viewport.addEventListener("resize", update);
    return () => viewport.removeEventListener("resize", update);
  }, [bar]);

  return open;
}

/**
 * Put it last inside the screen's outermost column: sticky only lasts as long as its parent.
 * It is wider than that column below lg, or the cards' shadows would show beside it.
 */
export function BottomBar({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  const ref = React.useRef<HTMLDivElement>(null);
  const keyboardOpen = useKeyboardOpen(ref);

  React.useEffect(() => (ref.current ? pinBar(ref.current) : undefined), []);

  return (
    <div
      ref={ref}
      data-slot="bottom-bar"
      className={cn(
        "flex flex-col gap-2 loose-bars:static",
        "max-lg:glass-bar max-lg:sticky max-lg:bottom-0 max-lg:z-bar max-lg:-mx-4 max-lg:border-t-thick max-lg:border-ink max-lg:px-4 max-lg:pt-4 max-lg:pb-[max(--spacing(4),env(safe-area-inset-bottom))]",
        "max-lg:short:pt-2 max-lg:short:pb-[max(--spacing(2),env(safe-area-inset-bottom))]",
        keyboardOpen && "max-lg:hidden",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
