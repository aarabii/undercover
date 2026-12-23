// Bars pinned to the top or bottom may take this much of the screen. Beyond it, as with large
// text or a phone held sideways, they scroll away with the page instead.
const MOST_OF_SCREEN = 0.4;
const LOW_SCREEN_PX = 500;

const bars = new Set<HTMLElement>();
let observer: ResizeObserver | undefined;

function check(): void {
  const root = document.documentElement;
  // Measured as if pinned, or letting go would make them fit again
  root.removeAttribute("data-loose-bars");
  const pinned = [...bars].filter((bar) => getComputedStyle(bar).position === "sticky");
  const taken = pinned.reduce((sum, bar) => sum + bar.offsetHeight, 0);
  const loose = window.innerHeight < LOW_SCREEN_PX || taken > window.innerHeight * MOST_OF_SCREEN;
  root.toggleAttribute("data-loose-bars", loose);

  // Stops the bottom bar from covering whatever a keyboard user has just tabbed to
  const bottom = pinned.find((bar) => bar.dataset.slot === "bottom-bar");
  root.style.scrollPaddingBottom = bottom && !loose ? `${bottom.offsetHeight}px` : "";
}

/** Counts a sticky bar towards the limit. Returns the function that stops it. */
export function pinBar(bar: HTMLElement): () => void {
  if (!observer) {
    observer = new ResizeObserver(check);
    window.addEventListener("resize", check);
  }
  bars.add(bar);
  observer.observe(bar);
  return () => {
    bars.delete(bar);
    observer?.unobserve(bar);
    check();
  };
}
