import { afterEach, describe, expect, it, vi } from "vitest";
import { rowsWritten } from "./support/worker";
import {
  alarmTime,
  eventually,
  lobby,
  roomState,
  runNextAlarm,
  settle,
  startGame,
  type Client,
} from "./support/game";

afterEach(() => vi.useRealTimers());

describe("Rows written", () => {
  // The free tier's daily quota is what limits how many games can be played.
  it("stays within 64 for a normal 8-player, 3-round game", async () => {
    const { code, host, all } = await lobby(8);

    const taps = [{ difficulty: "easy" }, { discussionSeconds: 120 }, { mrWhiteCount: 1 }, { mrWhiteCount: 0 }];
    for (const payload of taps) {
      host.send({ type: "host.settings.update", payload });
      const [key, value] = Object.entries(payload)[0];
      await host.until((view) => view.settings[key] === value, key);
    }

    await startGame(host, code);
    const { players } = await roomState(code);
    const undercover = players.find((p: any) => p.role === "UNDERCOVER").id;

    let round = 0;
    while (host.view.phase !== "GAME_OVER") {
      round++;
      await runNextAlarm(code);
      await host.until((view) => view.phase === "VOTING", "voting");
      const alive = (await roomState(code)).players.filter((p: any) => p.status === "active");
      const target = round < 3 ? alive.find((p: any) => p.id !== undercover).id : undercover;
      const other = alive.find((p: any) => p.id !== target).id;
      let cast = 0;
      for (const player of alive) {
        const client = all.find((c) => c.playerId === player.id)!;
        client.send({ type: "vote.cast", payload: { targetId: player.id === target ? other : target } });
        cast++;
        await host.until((view) => view.phase !== "VOTING" || view.votedCount === cast, `vote ${cast}`);
      }
      await host.until((view) => view.phase === "ELIMINATION", "verdict");
      await runNextAlarm(code);
      await host.until((view) => view.phase !== "ELIMINATION", "next round");
    }
    host.send({ type: "host.playAgain" });
    await host.until((view) => view.phase === "LOBBY", "rematch");

    expect(round).toBe(3);
    console.log("ROWS", rowsWritten(code));
    expect(rowsWritten(code)).toBeLessThanOrEqual(64);
  });
});

/** Rows written from the moment `leaver` leaves until their socket has gone. */
async function rowsForLeaving(code: string, leaver: Client) {
  const before = rowsWritten(code);
  leaver.send({ type: "leave" });
  await eventually(() => leaver.closed, "socket closed");
  await settle();
  return rowsWritten(code) - before;
}

describe("Rows written when a player goes", () => {
  it("saves a leave in the lobby once", async () => {
    const { code, all } = await lobby(5);
    expect(await rowsForLeaving(code, all[2])).toBe(1);
  });

  it("saves a leave during a game once", async () => {
    const { code, host, all } = await lobby(6);
    await startGame(host, code);
    expect(await rowsForLeaving(code, all[2])).toBe(1);
  });

  it("saves a kick once", async () => {
    const { code, host, all } = await lobby(5);
    const before = rowsWritten(code);
    host.send({ type: "host.kick", payload: { playerId: all[2].playerId } });
    await eventually(() => all[2].closed, "socket closed");
    await settle();
    expect(rowsWritten(code) - before).toBe(1);
  });

  it("still schedules the cleanup when the last player leaves", async () => {
    const { code, host } = await lobby(1);
    const left = Date.now();
    await rowsForLeaving(code, host);
    expect(await alarmTime(code)).toBeGreaterThanOrEqual(left + 30 * 60 * 1000);
    await runNextAlarm(code);
    expect(await roomState(code)).toBeNull();
  });

  it("keeps the earlier deadline when the last socket leaves", async () => {
    const { code, host, all } = await lobby(2);
    await all[1].drop();
    const release = await alarmTime(code);
    await rowsForLeaving(code, host);
    expect(await alarmTime(code)).toBe(release);
  });
});
