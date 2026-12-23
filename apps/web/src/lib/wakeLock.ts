import { useEffect } from "react";

/** Keeps the screen on while active. Silent where unsupported or refused. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    const wakeLock = (navigator as Navigator & { wakeLock?: WakeLock }).wakeLock;
    if (!active || !wakeLock) return;

    let sentinel: WakeLockSentinel | null = null;
    let stopped = false;
    let latest = 0;
    const drop = (lock: WakeLockSentinel | null) => lock?.release().catch(() => {});

    const acquire = async () => {
      if (document.visibilityState !== "visible") return;
      const attempt = ++latest;
      try {
        const lock = await wakeLock.request("screen");
        if (stopped || attempt !== latest) return void drop(lock);
        drop(sentinel);
        sentinel = lock;
      } catch {
        // Low battery or a browser policy: nothing to tell the player
      }
    };

    // The browser drops the lock whenever the page is hidden, so ask again on return
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", acquire);
      drop(sentinel);
    };
  }, [active]);
}
