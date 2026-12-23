import { afterEach, describe, expect, it, vi } from "vitest";
import { evictDurableObject, runInDurableObject, SELF } from "cloudflare:test";
import { rowsWritten } from "./support/worker";
import {
  alarmTime,
  Client,
  eventually,
  everyoneLeaves,
  lobby,
  roomState,
  runNextAlarm,
  settle,
  startGame,
  stubFor,
} from "./support/game";

afterEach(() => vi.useRealTimers());

const presences = async (code: string) =>
  (await roomState(code)).players.map((p: any) => p.presence);

async function wake(code: string) {
  await evictDurableObject(stubFor(code));
  await (await SELF.fetch(`http://localhost/rooms/${code}`)).text();
}

/** What a restart leaves behind: seats saved as online, and no sockets. */
async function strand(code: string) {
  await runInDurableObject(stubFor(code), (_room, ctx) => {
    const room = JSON.parse(ctx.storage.sql.exec("SELECT state FROM room_state").one().state as string);
    for (const player of room.players) {
      player.presence = "online";
      delete player.disconnectedAt;
    }
    ctx.storage.sql.exec("UPDATE room_state SET state = ?", JSON.stringify(room));
  });
  await evictDurableObject(stubFor(code));
}

describe("Seats without a socket", () => {
  it("are marked away when the room wakes, and the room is cleaned up", async () => {
    const { code, host, all } = await lobby(5);
    await startGame(host, code);
    for (const client of all) await client.drop();
    await strand(code);

    let alarms = 0;
    while (alarms < 20 && (await runNextAlarm(code))) alarms++;
    expect(alarms).toBeLessThan(12);
    expect(await roomState(code)).toBeNull();
  });

  it("still get their votes counted when the server restarts just before the end", async () => {
    const { code, host, all } = await lobby(5);
    await startGame(host, code);
    await runNextAlarm(code);
    await host.until((view) => view.phase === "VOTING", "voting");
    const target = all[4].playerId!;
    for (const voter of all.slice(0, 4)) voter.send({ type: "vote.cast", payload: { targetId: target } });
    await host.until((view) => view.votedCount === 4, "four votes");
    await runInDurableObject(stubFor(code), (room: any) => room.flushIfDirty()); // cast a while ago

    vi.setSystemTime((await roomState(code)).endsAt - 2000);
    await evictDurableObject(stubFor(code), { webSockets: "close" });
    await settle();
    await runNextAlarm(code); // before any phone is back
    for (const client of all) await client.rejoin();
    await runNextAlarm(code);

    const room = await roomState(code);
    expect(room.players.find((p: any) => p.id === target).eliminated.reason).toBe("VOTED");
    expect(room.players.filter((p: any) => p.eliminated)).toHaveLength(1);
  });

  it("are not invented for players who are connected", async () => {
    const { code } = await lobby(4);
    const written = rowsWritten(code);
    await wake(code);
    expect(await presences(code)).toEqual(["online", "online", "online", "online"]);
    expect(rowsWritten(code)).toBe(written);
  });

  it("do not pile up when one socket says hello as several people", async () => {
    const { code, host } = await lobby(1);
    const script = await new Client(code, "Script").open();
    for (const token of ["a", "b", "c"]) {
      script.token = token;
      script.playerId = undefined;
      await script.join();
      await settle();
    }
    expect(await presences(code)).toEqual(["online", "away", "away", "online"]);
    expect(host.closed).toBe(false);
  });
});

describe("A socket that is closing", () => {
  it("is not listened to", async () => {
    const { code, all } = await lobby(4);
    await all[1].drop();
    await runInDurableObject(stubFor(code), async (room: any) => {
      await room.onStart();
      const conn = { readyState: WebSocket.CLOSING, state: { playerId: all[1].playerId }, send() {} };
      await room.onMessage(conn, '{"type":"heartbeat"}');
    });
    expect((await presences(code))[1]).toBe("away");
  });
});

describe("Messages that change nothing", () => {
  it("write nothing", async () => {
    const { code, host, all } = await lobby(4);
    const written = rowsWritten(code);
    host.send({ type: "host.lock", payload: { locked: false } });
    host.send({ type: "host.settings.update", payload: {} });
    all[1].send({ type: "profile.update", payload: {} });
    all[2].hello();
    await settle();
    expect(rowsWritten(code)).toBe(written);
  });

  it("include voting for the same player again", async () => {
    const { code, host, all } = await lobby(4);
    await startGame(host, code);
    await runNextAlarm(code);
    const vote = { type: "vote.cast", payload: { targetId: host.playerId } };
    all[1].send(vote);
    await host.until((view) => view.votedCount === 1, "vote");
    const written = rowsWritten(code);
    all[1].send(vote);
    await settle();
    expect(rowsWritten(code)).toBe(written);
  });
});

describe("A socket's message allowance", () => {
  it("closes a socket that floods, after at most 60 rows", async () => {
    const { code, host } = await lobby(1);
    const written = rowsWritten(code);
    for (let i = 0; i < 200; i++) {
      host.send({ type: "host.lock", payload: { locked: i % 2 === 0 } });
    }
    await eventually(() => host.closed, "closed");
    expect(host.closeCode).toBe(1008);
    expect(rowsWritten(code) - written).toBeLessThanOrEqual(60);
  });

  it("lets a host approve a full room at once", async () => {
    const { code, host } = await lobby(1);
    host.send({ type: "host.settings.update", payload: { maxPlayers: 20 } });
    const guests: Client[] = [];
    for (let i = 1; i < 20; i++) {
      const guest = await new Client(code, `P${i}`).open();
      await guest.join();
      guests.push(guest);
    }
    for (const guest of guests) {
      host.send({ type: "host.approve", payload: { playerId: guest.playerId } });
    }
    await host.until((view) => view.players.filter((p: any) => p.status === "active").length === 20, "all in");
    expect(host.closed).toBe(false);
  });
});

describe("A room's write allowance", () => {
  const drain = (code: string) =>
    runInDurableObject(stubFor(code), (room: any) => {
      room.rows = { left: 0, at: Date.now() };
    });
  const stored = (code: string) =>
    runInDurableObject(stubFor(code), (_room, ctx) =>
      JSON.parse(ctx.storage.sql.exec("SELECT state FROM room_state").one().state as string),
    );

  it("caps what a script that keeps reconnecting can write, and saves the outcome later", async () => {
    const { code, host } = await lobby(1);
    const before = rowsWritten(code);
    let last = "";
    for (let socket = 0; socket < 8; socket++) {
      await host.rejoin();
      for (let i = 0; i < 55; i++) {
        last = `${socket}-${i}`;
        host.send({ type: "profile.update", payload: { avatar: { style: "a", seed: last } } });
      }
      await host.until((view) => view.players[0].avatar.seed === last, "the last change");
    }
    expect(rowsWritten(code) - before).toBeLessThanOrEqual(150);
    expect((await stored(code)).players[0].avatar.seed).not.toBe(last);

    await runInDurableObject(stubFor(code), async (room: any) => {
      room.rows.at -= 60_000;
      await room.retryOwed();
    });
    expect((await stored(code)).players[0].avatar.seed).toBe(last);
  });

  it("survives sleep, or a flood would only have to pause", async () => {
    const { code, host } = await lobby(1);
    await runInDurableObject(stubFor(code), (room: any) => {
      room.rows = { left: 3, at: Date.now() };
    });
    host.send({ type: "host.lock", payload: { locked: true } });
    await host.until((view) => view.locked, "the lock");
    await wake(code);
    const left = await runInDurableObject(stubFor(code), (room: any) => room.rows.left);
    expect(left).toBeLessThan(4);
  });

  it("keeps the game on time while writes wait", async () => {
    const { code, host, all } = await lobby(4);
    await startGame(host, code);
    await drain(code);
    const before = rowsWritten(code);
    host.send({ type: "host.skip" });
    await all[1].until((view) => view.phase === "VOTING", "voting");
    vi.setSystemTime(all[1].view.endsAt);
    await runInDurableObject(stubFor(code), async (room: any) => {
      room.rows.at = Date.now();
      await room.retryOwed();
    });
    await all[1].until((view) => view.phase === "ELIMINATION", "the verdict");
    expect(rowsWritten(code)).toBe(before);
    expect(all[1].errors).toEqual([]);
  });

  it("ends a vote on time even while people keep sending messages", async () => {
    const { code, host, all } = await lobby(4);
    await startGame(host, code);
    vi.useRealTimers(); // this one needs a clock that runs
    await drain(code);
    host.send({ type: "host.skip" });
    await all[1].until((view) => view.phase === "VOTING", "voting");
    await runInDurableObject(stubFor(code), (room: any) => {
      room.roomState = { ...room.roomState, endsAt: Date.now() + 1500 };
    });
    for (let i = 0; i < 20 && all[1].view.phase === "VOTING"; i++) {
      all[1].send({ type: "vote.cast", payload: { targetId: all[2 + (i % 2)].playerId } });
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    expect(all[1].view.phase).toBe("ELIMINATION");
  });

  it("does not keep a drained room for ever once everyone has gone", async () => {
    const { code, all } = await lobby(4);
    await drain(code);
    await everyoneLeaves(code, all);
    // Either the timer that waits for the next row or the stored alarm moves it on.
    let steps = 0;
    while (steps++ < 40 && (await roomState(code))) {
      const waited = await runInDurableObject(stubFor(code), async (room: any) => {
        if (!room.retryTimer) return false;
        room.rows.at -= 10_000;
        await room.retryOwed();
        return true;
      });
      if (!waited) await runNextAlarm(code);
    }
    expect(await roomState(code)).toBeNull();
  });
});

describe("Votes and settings", () => {
  const stored = (code: string) =>
    runInDurableObject(stubFor(code), (_room, ctx) =>
      JSON.parse(ctx.storage.sql.exec("SELECT state FROM room_state").one().state as string),
    );

  it("are saved together a little later, or with the next change that matters", async () => {
    const { code, host, all } = await lobby(8);
    await startGame(host, code);
    await runNextAlarm(code);
    await host.until((view) => view.phase === "VOTING", "voting");
    const before = rowsWritten(code);
    for (const [i, voter] of all.slice(0, 7).entries()) {
      voter.send({ type: "vote.cast", payload: { targetId: all[(i + 1) % 8].playerId } });
    }
    await host.until((view) => view.votedCount === 7, "seven votes");
    expect(rowsWritten(code)).toBe(before);

    await runInDurableObject(stubFor(code), (room: any) => room.retryOwed());
    expect(rowsWritten(code) - before).toBe(1);
    expect(Object.keys((await stored(code)).game.votes)).toHaveLength(7);

    all[7].send({ type: "vote.cast", payload: { targetId: all[0].playerId } });
    await host.until((view) => view.phase === "ELIMINATION", "the verdict");
    await settle();
    expect((await stored(code)).phase).toBe("ELIMINATION");
  });

  it("never wait behind messages that change nothing", async () => {
    const { code, host } = await lobby(2);
    await runInDurableObject(stubFor(code), (room: any) => {
      room.saveDelayMs = 40;
    });
    host.send({ type: "host.settings.update", payload: { discussionSeconds: 120 } });
    await host.until((view) => view.settings.discussionSeconds === 120, "the setting");
    for (let i = 0; i < 10; i++) {
      host.send({ type: "host.settings.update", payload: { discussionSeconds: 120 } });
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect((await stored(code)).settings.discussionSeconds).toBe(120);
  });
});

describe("When the only admitted player leaves", () => {
  it("closes the room on those still waiting", async () => {
    const { code, host } = await lobby(1);
    const knock = await new Client(code, "Knock").open();
    await knock.join();
    host.send({ type: "leave" });
    await eventually(() => knock.messages.some((m) => m.type === "roomClosed"), "roomClosed");
    expect(await roomState(code)).toBeNull();
    expect(await alarmTime(code)).toBeNull();
  });
});

describe("A late close of a replaced socket", () => {
  it("does not start the idle timer while its successor is connected", async () => {
    const { code, host } = await lobby(1);
    const old = host.ws;
    await host.rejoin();
    old.close(1000, "");
    await settle();
    expect(await alarmTime(code)).toBeNull();
  });
});

describe("While the database refuses writes", () => {
  async function refuseWrites(code: string): Promise<() => Promise<void>> {
    let repair = () => {};
    await runInDurableObject(stubFor(code), (room: any) => {
      room.retryMs = 10;
      const storage = room.ctx.storage;
      const { exec } = storage.sql;
      const { setAlarm } = storage;
      storage.sql.exec = () => {
        throw new Error("simulated: quota");
      };
      storage.setAlarm = async () => {
        throw new Error("simulated: quota");
      };
      repair = () => {
        storage.sql.exec = exec;
        storage.setAlarm = setAlarm;
      };
    });
    return () => runInDurableObject(stubFor(code), () => repair());
  }
  const retrying = (code: string) =>
    runInDurableObject(stubFor(code), (room: any) => room.retryTimer !== undefined);

  it("keeps the game moving, then saves and stops retrying", async () => {
    const { code, host, all } = await lobby(4);
    await startGame(host, code);
    const repair = await refuseWrites(code);
    host.send({ type: "host.skip" });
    await all[1].until((view) => view.phase === "VOTING", "voting");

    vi.setSystemTime(all[1].view.endsAt);
    await all[1].until((view) => view.phase === "ELIMINATION", "verdict without an alarm");

    await repair();
    await eventually(async () => !(await retrying(code)), "retries to stop");
    const stored = await runInDurableObject(stubFor(code), (_room, ctx) =>
      JSON.parse(ctx.storage.sql.exec("SELECT state FROM room_state").one().state as string),
    );
    expect(stored.phase).toBe("ELIMINATION");
    expect(await alarmTime(code)).toBe(stored.endsAt);
  });

  it("lets the object sleep when no timed step is coming or nobody is there", async () => {
    const waiting = await lobby(2);
    let repair = await refuseWrites(waiting.code);
    waiting.host.send({ type: "host.lock", payload: { locked: true } });
    await waiting.all[1].until((view) => view.locked, "the lock");
    expect(await retrying(waiting.code)).toBe(false);
    await repair();

    const playing = await lobby(4);
    await startGame(playing.host, playing.code);
    repair = await refuseWrites(playing.code);
    playing.host.send({ type: "host.skip" });
    await playing.all[1].until((view) => view.phase === "VOTING", "voting");
    await everyoneLeaves(playing.code, playing.all);
    await eventually(async () => !(await retrying(playing.code)), "retries to stop");
    await repair();
  });
});

describe("A socket that fails instead of closing", () => {
  it("frees its seat at once", async () => {
    const { code, all } = await lobby(3);
    await runInDurableObject(stubFor(code), async (room: any) => {
      const [conn] = [...room.getConnections()].filter((c: any) => c.state.playerId === all[2].view.me.id);
      await room.onError(conn, new Error("simulated: protocol error"));
      expect(room.roomState.players.find((p: any) => p.id === all[2].view.me.id).presence).toBe("away");
    });
  });
});
