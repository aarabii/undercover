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
        "sticky bottom-0 z-30 flex flex-col gap-2 border-t-[3px] border-black bg-canvas pt-3 max-lg:-mx-4 max-lg:px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:border-t-0 lg:bg-transparent lg:p-0 loose-bars:static",
        keyboardOpen && "max-lg:hidden",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
