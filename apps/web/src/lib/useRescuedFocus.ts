import { useEffect, useRef, type RefObject } from "react";

/** When a change removes the focused control, the heading takes over from the top of the page. */
export function useRescuedFocus(change: string, heading: RefObject<HTMLElement | null>): void {
  const last = useRef<Element | null>(null);

  useEffect(() => {
    last.current = document.activeElement;
    const note = (event: FocusEvent) => (last.current = event.target as Element);
    document.addEventListener("focusin", note);
    return () => document.removeEventListener("focusin", note);
  }, []);

  useEffect(() => {
    if (last.current && !last.current.isConnected && document.activeElement === document.body) {
      heading.current?.focus({ preventScroll: true });
    }
  }, [change, heading]);
}
