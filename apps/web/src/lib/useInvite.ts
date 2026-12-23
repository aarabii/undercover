import { useEffect, useRef, useState } from "react";

export type InviteStatus = "idle" | "copied" | "failed";

const COPIED_MS = 2500;

export function inviteUrl(code: string): string {
  return `${window.location.origin}/r/${code}`;
}

// In-app browsers and plain-http pages have no clipboard API.
function copyBySelection(text: string): boolean {
  const focused = document.activeElement;
  const box = document.createElement("textarea");
  box.value = text;
  box.readOnly = true;
  box.style.cssText = "position:fixed;top:0;opacity:0";
  // An open dialog keeps focus to itself, so the box has to live inside it.
  (document.querySelector('[role="dialog"]') ?? document.body).append(box);
  box.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    box.remove();
    if (focused instanceof HTMLElement) focused.focus();
  }
}

export function useInvite(code: string) {
  const [status, setStatus] = useState<InviteStatus>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    const url = inviteUrl(code);
    let copied = true;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      copied = copyBySelection(url);
    }
    clearTimeout(timer.current);
    setStatus(copied ? "copied" : "failed");
    if (copied) timer.current = setTimeout(() => setStatus("idle"), COPIED_MS);
  };

  const share = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({
        title: `Join my Undercover game: ${code}`,
        text: `Join my Undercover game with room code ${code}!`,
        url: inviteUrl(code),
      });
    } catch (err) {
      // Closing the share sheet is a choice, not a failure.
      if ((err as Error)?.name !== "AbortError") await copy();
    }
  };

  return { status, copy, share };
}
