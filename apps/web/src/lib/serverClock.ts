// Delays on the way only ever lower a sample, so the highest one is the truest
const JUMP_MS = 30 * 60_000;

/** Tracks serverNow - Date.now() for one socket. */
export class ServerClock {
  private best: number | null = null;
  private stale = false;

  observe(serverNow: number, now = Date.now()): void {
    const sample = serverNow - now;
    // A sleeping phone can hold a message for minutes, but not this long: its clock was changed
    if (this.best === null || this.stale || sample > this.best || this.best - sample > JUMP_MS) {
      this.best = sample;
    }
    this.stale = false;
  }

  offset(fallback: number): number {
    return this.best ?? fallback;
  }

  /** The next sample replaces the old one, which stays in use until then. */
  reset(): void {
    this.stale = true;
  }
}

export const serverClock = new ServerClock();
