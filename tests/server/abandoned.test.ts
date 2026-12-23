import { afterEach, describe, expect, it, vi } from "vitest";
import { evictDurableObject, runInDurableObject } from "cloudflare:test";
import { rowsWritten } from "./support/worker";
import {
  alarmTime,
  everyoneLeaves,
  lobby,
  playToGameOver,
  roomState,
  runNextAlarm,
  startGame,
  stubFor,
  type Client,
} from "./support/game";

afterEach(() => vi.useRealTimers());

/** Everyone leaves, then the room's own alarms run until none is left. */
async function abandon(code: string, all: Client[]) {
  const before = rowsWritten(code);
  await everyoneLeaves(code, all);
  let alarms = 0;
  while (alarms < 40 && (await runNextAlarm(code))) alarms++;
  return { alarms, rows: rowsWritten(code) - before };
}

async function expectGone(code: string) {
  expect(await roomState(code)).toBeNull();
  expect(await alarmTime(code)).toBeNull();
}

describe("A room everyone has left", () => {
  it.each([
    ["in the lobby", async () => lobby(4)],
    [
      "in the middle of a game",
      async () => {
        const game = await lobby(5);
        await startGame(game.host, game.code);
        return game;
      },
    ],
    ["at game over", async () => playToGameOver(4)],
  ])("goes quiet and is deleted, %s", async (_name, setUp) => {
    const { code, all } = await setUp();
    const { alarms, rows } = await abandon(code, all);
    expect(alarms).toBeLessThan(12);
    expect(rows).toBeLessThanOrEqual(30);
    await expectGone(code);
  });

  it("is kept for 30 minutes before it is deleted", async () => {
    const { code, all } = await playToGameOver(4);
    const left = Date.now();
    await everyoneLeaves(code, all);
    expect(await alarmTime(code)).toBeGreaterThanOrEqual(left + 30 * 60 * 1000);
  });

  it("that was already looping cleans itself up at its next alarm", async () => {
    const { code, all } = await playToGameOver(4);
    await everyoneLeaves(code, all);
    // What the old code left behind: everyone long gone and an alarm due at once.
    await runInDurableObject(stubFor(code), async (room: any, state) => {
      for (const player of room.roomState.players) {
        player.disconnectedAt = Date.now() - 3_600_000;
      }
      await state.storage.setAlarm(Date.now() + 60_000);
    });
    // Deploying the fix restarts the object, so it wakes knowing only what is on disk.
    await evictDurableObject(stubFor(code));

    const before = rowsWritten(code);
    expect(await runNextAlarm(code)).toBe(true);
    await expectGone(code);
    expect(rowsWritten(code) - before).toBe(0);
  });
});
