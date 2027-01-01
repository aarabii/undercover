import type { Phase } from "@game/types";

/** How the light behind the page feels. The colours for each are in styles/tokens.css. */
type Mood = "talk" | "act" | "reveal";

const MOODS: Partial<Record<Phase, Mood>> = {
  DISCUSSION: "talk",
  VOTING: "act",
  MRWHITE_GUESS: "act",
  ELIMINATION: "reveal",
  GAME_OVER: "reveal",
};

/** Lights the page for this phase. Outside a game it goes back to its resting state. */
export function setMood(phase: Phase | undefined): void {
  const mood = phase && MOODS[phase];
  if (mood) document.documentElement.dataset.mood = mood;
  else delete document.documentElement.dataset.mood;
}

const CAN_FOLLOW = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

/** Makes a glow follow the mouse. Touch screens and reduced motion keep the still light. */
export function followPointer(glow: HTMLElement): void {
  if (!window.matchMedia(CAN_FOLLOW).matches) return;
  let x = 0;
  let y = 0;
  let frame = 0;

  const draw = () => {
    frame = 0;
    glow.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    document.documentElement.dataset.pointerLight = "";
  };

  window.addEventListener(
    "pointermove",
    (event) => {
      x = event.clientX;
      y = event.clientY;
      // A mouse can report faster than the screen redraws
      frame ||= requestAnimationFrame(draw);
    },
    { passive: true }
  );
}
