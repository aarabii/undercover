import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useGameStore } from "@/stores/gameStore";
import { errorCopy } from "@/lib/errorCopy";
import { Button } from "@/components/ui/button";
import { Loader2, X } from "lucide-react";

const SHOW_BAR_AFTER_MS = 2000;
const OFFER_RELOAD_AFTER_MS = 20_000;
const MESSAGE_MS = 6000;

/**
 * Puts the notices in the sticky header, or above everything while a dialog is open. The node is
 * moved rather than re-rendered, so the live regions survive and are announced only once.
 */
function useNoticeHost() {
  const [header] = useState(() => document.getElementById("play-header")?.parentElement ?? null);
  const [host] = useState(() => document.createElement("div"));

  useLayoutEffect(() => {
    if (!header) return;
    const root = document.documentElement;
    let floating = false;
    // Dialogs stay clear of the notices by shrinking by this much
    const measure = () => root.style.setProperty("--notice-height", `${floating ? host.offsetHeight : 0}px`);
    const place = () => {
      floating = document.body.hasAttribute("data-scroll-locked");
      host.className = floating ? "pointer-events-auto fixed inset-x-0 top-0 z-notice bg-paper" : "";
      host.toggleAttribute("data-floating", floating);
      (floating ? document.body : header).appendChild(host);
      measure();
    };
    place();
    const dialogs = new MutationObserver(place);
    dialogs.observe(document.body, { attributes: true, attributeFilter: ["data-scroll-locked"] });
    const size = new ResizeObserver(measure);
    size.observe(host);
    return () => {
      dialogs.disconnect();
      size.disconnect();
      host.remove();
      root.style.removeProperty("--notice-height");
    };
  }, [header, host]);

  return header ? host : null;
}

/** The connection bar, which rides in the sticky header, and server messages, which lie just below it for a few seconds. */
export default function RoomNotices() {
  const host = useNoticeHost();
  const lost = useGameStore((s) => s.connectionStatus !== "connected" && !s.hostNotReady);
  const error = useGameStore((s) => s.error);
  const setError = useGameStore((s) => s.setError);
  const [stage, setStage] = useState<"quiet" | "bar" | "reload">("quiet");

  useEffect(() => {
    if (!lost) return setStage("quiet");
    const bar = setTimeout(() => setStage("bar"), SHOW_BAR_AFTER_MS);
    const reload = setTimeout(() => setStage("reload"), OFFER_RELOAD_AFTER_MS);
    return () => {
      clearTimeout(bar);
      clearTimeout(reload);
    };
  }, [lost]);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [error, setError]);

  const content = (
    <div className="w-full text-ink">
      {/* Always mounted: screen readers ignore live regions that appear with their text */}
      <p role="status" aria-live="polite" className="sr-only" data-testid="connection-status">
        {stage === "quiet" ? "" : "Connection lost. Reconnecting."}
      </p>
      {stage !== "quiet" && (
        <div
          data-testid="connection-bar"
          className="flex items-center justify-center gap-2 border-t-thin border-ink bg-amber-base px-4 py-2 text-caption font-black"
        >
          <Loader2 aria-hidden className="size-4 animate-spin" />
          <span aria-hidden>Reconnecting...</span>
          {stage === "reload" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="ml-2"
              onClick={() => window.location.reload()}
            >
              Reload
            </Button>
          )}
        </div>
      )}
      {/* Lies over the page: pushing it down would move the vote tiles under a finger. */}
      <div role="status" aria-live="polite" className="absolute inset-x-0 top-full [[data-floating]_&]:static">
        {error && (
          <div
            data-testid="room-message"
            className="flex items-center justify-between gap-2 border-y-thin border-ink bg-danger px-4 py-1 text-caption font-bold text-on-danger"
          >
            <span className="mx-auto">{errorCopy(error)}</span>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="shrink-0"
              aria-label="Dismiss message"
              onClick={() => setError(null)}
            >
              <X className="size-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  return host ? createPortal(content, host) : content;
}
