import { describe, test, expect } from "bun:test";
import { ServerClock } from "../../apps/web/src/lib/serverClock";

describe("server clock", () => {
  test("ignores a message that waited on the way", () => {
    const clock = new ServerClock();
    clock.observe(10_000, 5_000);
    clock.observe(11_000, 18_000); // delayed by 12 s
    clock.observe(12_000, 307_000); // by five minutes, on a sleeping phone
    expect(clock.offset(0)).toBe(5_000);
  });

  test("takes a fresher sample", () => {
    const clock = new ServerClock();
    clock.observe(10_000, 6_000);
    clock.observe(20_000, 15_000);
    expect(clock.offset(0)).toBe(5_000);
  });

  test("starts over when the device clock jumped, or for a new socket", () => {
    const clock = new ServerClock();
    clock.observe(10_000, 5_000);
    clock.observe(11_000, 3_606_000); // clock set an hour ahead
    expect(clock.offset(0)).toBe(-3_595_000);
    clock.reset();
    expect(clock.offset(42)).toBe(-3_595_000); // no flicker while the new socket says hello
    clock.observe(20_000, 3_620_000);
    expect(clock.offset(42)).toBe(-3_600_000);
  });
});
