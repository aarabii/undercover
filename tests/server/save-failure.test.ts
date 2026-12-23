import { afterEach, describe, expect, it, vi } from "vitest";
import { runInDurableObject } from "cloudflare:test";
import { RoomStorage } from "../../apps/server/src/storage";
import {
  alarmTime,
  eventually,
  lobby,
  roomState,
  runNextAlarm,
  settle,
  startGame,
  stubFor,
  type Client,
} from "./support/game";

afterEach(() => vi.useRealTimers());

type Write = "sql" | "setAlarm";

/** What the Durable Object does once the daily write quota runs out. */
async function breakStorage(code: string, ...writes: Write[]) {
  const restore: (() => void)[] = [];
  const fail = () => {
    throw new Error("simulated: exceeded free tier rows written");
  };
  await runInDurableObject(stubFor(code), (room: any) => {
    room.saveDelayMs = 10; // votes are saved together, normally after a few seconds
    const storage = room.ctx.storage;
    if (writes.includes("sql")) {
      const sql = storage.sql;
      const exec = sql.exec;
      sql.exec = fail;
      restore.push(() => (sql.exec = exec));
    }
    if (writes.includes("setAlarm")) {
      const setAlarm = storage.setAlarm;
      storage.setAlarm = async () => fail();
      restore.push(() => (storage.setAlarm = setAlarm));
    }
  });
  return () => runInDurableObject(stubFor(code), () => restore.forEach((undo) => undo()));
}

const typesSince = (client: Client, from: number) => client.messages.slice(from).map((m) => m.type);

const storedRoom = (code: string) =>
  runInDurableObject(stubFor(code), (_room, ctx) =>
    JSON.parse(ctx.storage.sql.exec("SELECT state FROM room_state").one().state as string),
  );

async function voting() {
  const game = await lobby(4);
  await startGame(game.host, game.code);
  await runNextAlarm(game.code);
  await game.host.until((view) => view.phase === "VOTING", "voting");
  return game;
}

describe("When a save fails", () => {
  it("sends every player the new state and then the error", async () => {
    const { code, host, all } = await voting();
    await breakStorage(code, "sql", "setAlarm");
    const seen = all.map((client) => client.messages.length);

    all[1].send({ type: "vote.cast", payload: { targetId: host.playerId } });
    await eventually(() => all.every((c) => c.errors.includes("SAVE_FAILED")), "errors");

    all.forEach((client, i) => expect(typesSince(client, seen[i])).toEqual(["state", "error"]));
    expect(host.view.votedCount).toBe(1);
  });

  it("writes everything once saving works again", async () => {
    const { code, host, all } = await voting();
    const repair = await breakStorage(code, "sql");
    all[1].send({ type: "vote.cast", payload: { targetId: host.playerId } });
    await eventually(() => host.errors.includes("SAVE_FAILED"), "error");
    await repair();

    all[2].send({ type: "vote.cast", payload: { targetId: host.playerId } });
    await host.until((view) => view.votedCount === 2, "second vote");
    await eventually(async () => Object.keys((await storedRoom(code)).game.votes).length === 2, "both votes to be saved");
  });

  it("keeps a room playing when only the alarm cannot be set", async () => {
    const { code, host } = await lobby(4);
    const repair = await breakStorage(code, "setAlarm");
    host.send({ type: "host.start" });
    await eventually(() => host.errors.includes("SAVE_FAILED"), "error");
    expect(host.view.phase).toBe("ROLE_REVEAL");

    await repair();
    host.send({ type: "host.lock", payload: { locked: true } });
    await host.until((view) => view.locked, "locked");
    await settle();
    expect(await alarmTime(code)).toBe((await roomState(code)).endsAt);
  });
});

describe("RoomStorage", () => {
  it("still owes a write that threw, even a forced one", async () => {
    let broken = true;
    const written: unknown[] = [];
    const storage = new RoomStorage({
      put: async (_key, value) => {
        if (broken) throw new Error("quota");
        written.push(value);
      },
    });
    const room: any = { phase: "LOBBY", locked: false, players: [] };

    await expect(storage.saveRoom(room, true)).rejects.toThrow("quota");
    broken = false;
    expect(await storage.flushIfDirty(room)).toBe(true);
    expect(written).toEqual([room]);
  });
});
