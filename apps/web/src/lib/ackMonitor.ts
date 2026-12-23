export const ACK_TIMEOUT_MS = 2000;

export interface Timers {
  set: (fn: () => void, ms: number) => unknown;
  clear: (id: unknown) => void;
}

const browserTimers: Timers = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
};

/** Sends a ping and reports the link dead if nothing answers in time. */
export class AckMonitor {
  private timer: unknown = null;

  constructor(
    private ping: () => void,
    private onDead: () => void,
    private timers: Timers = browserTimers
  ) {}

  get pending(): boolean {
    return this.timer !== null;
  }

  check(): void {
    this.cancel();
    this.timer = this.timers.set(() => {
      this.timer = null;
      this.onDead();
    }, ACK_TIMEOUT_MS);
    this.ping();
  }

  ack(): void {
    this.cancel();
  }

  cancel(): void {
    if (this.timer !== null) this.timers.clear(this.timer);
    this.timer = null;
  }
}
