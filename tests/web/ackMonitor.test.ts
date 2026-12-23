import { describe, test, expect } from "bun:test";
import { AckMonitor, ACK_TIMEOUT_MS } from "../../apps/web/src/lib/ackMonitor";

function setup() {
  let next = 0;
  const timers = new Map<number, { fn: () => void; ms: number }>();
  const log: string[] = [];
  const monitor = new AckMonitor(
    () => log.push("ping"),
    () => log.push("dead"),
    {
      set: (fn, ms) => {
        timers.set(++next, { fn, ms });
        return next;
      },
      clear: (id) => void timers.delete(id as number),
    }
  );
  const fire = () => [...timers].forEach(([id, t]) => (timers.delete(id), t.fn()));
  return { monitor, timers, log, fire };
}

describe("heartbeat acknowledgement", () => {
  test("gives up after about two seconds of silence", () => {
    const { monitor, timers, log, fire } = setup();
    monitor.check();
    expect(ACK_TIMEOUT_MS).toBe(2000);
    expect([...timers.values()][0].ms).toBe(ACK_TIMEOUT_MS);
    expect(monitor.pending).toBe(true);
    fire();
    expect(log).toEqual(["ping", "dead"]);
    expect(monitor.pending).toBe(false);
  });

  test("an answer cancels the deadline", () => {
    const { monitor, log, fire } = setup();
    monitor.check();
    monitor.ack();
    fire();
    expect(log).toEqual(["ping"]);
  });

  test("a second check restarts the deadline instead of stacking timers", () => {
    const { monitor, timers } = setup();
    monitor.check();
    monitor.check();
    expect(timers.size).toBe(1);
  });
});
