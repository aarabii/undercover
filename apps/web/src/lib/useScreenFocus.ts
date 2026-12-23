import { useEffect, useRef, type RefObject } from "react";

const BUSY = "input, textarea, select, [contenteditable], [role=dialog], [role=alertdialog]";

/** When the screen changes, hand focus to its heading so nobody is left at the top of the page. */
export function useScreenFocus(screen: string, container: RefObject<HTMLElement | null>) {
  const shown = useRef(screen);

  useEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    // Never pull someone out of a field they are typing in, or out of a dialog
    if (document.activeElement?.closest(BUSY)) return;
    const heading = container.current?.querySelector<HTMLElement>("h1, [role=heading][aria-level='1']");
    if (!heading) return;
    heading.tabIndex = -1;
    heading.style.outline = "none";
    window.scrollTo(0, 0);
    heading.focus({ preventScroll: true });
  }, [screen, container]);
}
