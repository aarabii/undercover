import { afterEach, describe, expect, it, vi } from "vitest";
import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import {
  alarmTime,
  eventually,
  everyoneLeaves,
  lobby,
  reserve,
  roomState,
  runNextAlarm,
  startGame,
  stubFor,
} from "./support/game";

afterEach(() => vi.useRealTimers());

const runEarly = (code: string) => runDurableObjectAlarm(stubFor(code));
const redeliver = (code: string) => runInDurableObject(stubFor(code), (room: any) => room.onAlarm());

async function discussion() {
  const game = await lobby(4);
  await startGame(game.host, game.code);
  return { ...game, endsAt: (await roomState(game.code)).endsAt as number };
}

describe("Alarm timing", () => {
  it("does not cut a phase short when an alarm runs early", async () => {
    const { code, endsAt } = await discussion();
    expect(await runEarly(code)).toBe(true);
    expect((await roomState(code)).phase).toBe("DISCUSSION");
    expect(await alarmTime(code)).toBe(endsAt);
  });

  it("treats an alarm within a second of the deadline as due", async () => {
    const { code, endsAt } = await discussion();
    vi.setSystemTime(endsAt - 800);
    await runEarly(code);
    expect((await roomState(code)).phase).toBe("VOTING");
  });

  it("does not skip a phase when an alarm is delivered twice", async () => {
    const { code } = await discussion();
    await runNextAlarm(code);
    await redeliver(code);
    const room = await roomState(code);
    expect(room.phase).toBe("VOTING");
    expect(await alarmTime(code)).toBe(room.endsAt);
  });

  it("keeps a reservation whose alarm runs early", async () => {
    const code = await reserve();
    const expiry = await alarmTime(code);
    await runEarly(code);
    expect(await alarmTime(code)).toBe(expiry);
  });

  it("keeps an emptied lobby for its 30 minutes if the grace alarm is redelivered", async () => {
    // One player, so the first delivery releases every seat and the second finds nothing due.
    const { code, all } = await lobby(1);
    await everyoneLeaves(code, all);
    await runNextAlarm(code);
    const cleanup = await alarmTime(code);
    await redeliver(code);
    expect(await roomState(code)).not.toBeNull();
    expect(Math.abs((await alarmTime(code))! - cleanup!)).toBeLessThan(1000);
  });

  it("backs off when the same deadline looks early again and again", async () => {
    const { code, endsAt } = await discussion();
    for (const margin of [0, 1000, 2000, 4000]) {
      await runEarly(code);
      expect(await alarmTime(code)).toBe(endsAt + margin);
    }
    expect((await roomState(code)).phase).toBe("DISCUSSION");
  });

  it("asks to be retried when the next alarm cannot be stored", async () => {
    const { code, host, endsAt } = await discussion();
    vi.setSystemTime(endsAt);
    await runInDurableObject(stubFor(code), async (room: any) => {
      const storage = room.ctx.storage;
      const setAlarm = storage.setAlarm;
      storage.setAlarm = async () => {
        throw new Error("simulated: storage unavailable");
      };
      await expect(room.onAlarm()).rejects.toThrow();
      storage.setAlarm = setAlarm;
    });
    await eventually(() => host.errors.includes("SAVE_FAILED"), "error");
    expect(host.view.phase).toBe("VOTING");

    await redeliver(code);
    expect(await alarmTime(code)).toBe((await roomState(code)).endsAt);
  });
});
