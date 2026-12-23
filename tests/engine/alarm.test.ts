import { describe, expect, it } from "bun:test";
import type { Room } from "@game/types";
import { reduce, nextAlarm, type Action } from "../../packages/engine/src";
import { createMockContext } from "./test-utils";

const START = 1_710_000_000_000;
const avatar = { style: "lorelei", seed: "x" };

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A lobby driven through reduce, with a clock the test owns. */
function game(rng: () => number = () => 0.5) {
  let id = 0;
  let now = START;
  const ctx = () => createMockContext({ now, rng, newId: () => `p${++id}` });
  let room = reduce(
    null as unknown as Room,
    {
      type: "createRoom",
      payload: { code: "ABCDEF", hostId: "p0", hostTokenHash: "t0", hostProfile: { name: "Host", avatar } },
    },
    ctx(),
  ).state;

  const api = {
    get room() {
      return room;
    },
    get now() {
      return now;
    },
    wait(ms: number) {
      now += ms;
    },
    act(action: Action) {
      const result = reduce(room, action, ctx());
      if (!result.error) room = result.state;
      return result;
    },
    hello(token: string) {
      const known = room.players.find((p) => p.tokenHash === token);
      return api.act({
        type: "hello",
        tokenHash: token,
        playerId: known?.id,
        payload: { code: "ABCDEF", profile: { name: `N${token}`, avatar } },
      });
    },
    player(token: string) {
      return room.players.find((p) => p.tokenHash === token)!;
    },
    join(token: string) {
      api.hello(token);
      api.act({ type: "host.approve", playerId: room.hostId, payload: { playerId: api.player(token).id } });
      return api.player(token).id;
    },
    drop(token: string) {
      api.act({ type: "disconnect", playerId: api.player(token).id });
    },
    /** Runs the next alarm, at its deadline or now if that has already passed. */
    fire() {
      const due = nextAlarm(room);
      if (due === null) return null;
      now = Math.max(now, due);
      api.act({ type: "tick", now });
      return now;
    },
  };
  return api;
}

describe("Host-away deadline", () => {
  it("is not scheduled when nobody could take over", () => {
    const g = game();
    for (const token of ["t1", "t2", "t3"]) g.join(token);
    g.act({ type: "host.start", playerId: "p0" });
    g.act({ type: "host.skip", playerId: "p0" });
    g.act({ type: "host.pause", playerId: "p0" });
    for (const token of ["t0", "t1", "t2", "t3"]) g.drop(token);
    expect(nextAlarm(g.room)).toBeNull();
  });

  it("leaves the host role alone rather than passing it between absent players", () => {
    const g = game();
    g.join("t1");
    g.drop("t1");
    g.drop("t0");
    g.wait(20_000);
    g.act({ type: "tick", now: g.now });
    expect(g.room.players).toHaveLength(0);
    expect(nextAlarm(g.room)).toBeNull();
  });

  it("does not count a pending stranger as an heir", () => {
    const g = game();
    g.hello("t1");
    g.drop("t0");
    expect(nextAlarm(g.room)).toBe(g.now + 15_000);
    g.fire();
    expect(g.room.hostId).toBe("p0");
    expect(nextAlarm(g.room)).toBeNull();
  });

  it("hands over once an admitted player is online again", () => {
    const g = game();
    const friend = g.join("t1");
    g.join("t2");
    g.join("t3");
    g.act({ type: "host.start", playerId: "p0" });
    g.act({ type: "host.skip", playerId: "p0" });
    g.act({ type: "host.pause", playerId: "p0" });
    for (const token of ["t0", "t1", "t2", "t3"]) g.drop(token);
    g.wait(60_000);
    expect(nextAlarm(g.room)).toBeNull();

    g.hello("t1");
    g.fire();
    expect(g.room.hostId).toBe(friend);
    expect(nextAlarm(g.room)).toBeNull();
  });

  it("still hands the role to an absent player when the host leaves on purpose", () => {
    const g = game();
    const friend = g.join("t1");
    g.drop("t1");
    g.act({ type: "leave", playerId: "p0" });
    expect(g.room.hostId).toBe(friend);
  });
});

describe("Random games with random disconnects", () => {
  it("always schedules the next deadline after the alarm that just ran", () => {
    let alarms = 0;
    let finished = 0;
    const stuck: string[] = [];

    for (let seed = 1; seed <= 400; seed++) {
      const rng = mulberry32(seed);
      const pick = <T>(list: T[]): T => list[Math.floor(rng() * list.length)];
      const g = game(rng);
      const tokens = ["t0"];
      const newcomer = () => {
        tokens.push(`t${tokens.length}`);
        return tokens[tokens.length - 1];
      };
      const fire = (step: number) => {
        const ran = g.fire();
        if (ran === null) return;
        alarms++;
        const next = nextAlarm(g.room);
        if (next !== null && next <= ran) stuck.push(`seed ${seed} step ${step} in ${g.room.phase}`);
      };
      for (let i = 0; i < 7; i++) g.join(newcomer());

      for (let step = 0; step < 150; step++) {
        const { players, hostId: host, phase, paused, locked } = g.room;
        const any = players.length ? pick(players) : undefined;
        const roll = rng();
        const before = phase;

        if (roll < 0.2 && any) g.act({ type: "disconnect", playerId: any.id });
        else if (roll < 0.32) g.hello(pick(tokens));
        else if (roll < 0.34 && tokens.length < 30) g.hello(newcomer());
        else if (roll < 0.38) {
          for (const p of players.filter((q) => q.status === "pending")) {
            g.act({ type: "host.approve", playerId: host, payload: { playerId: p.id } });
          }
        } else if (roll < 0.4 && any) g.act({ type: "leave", playerId: any.id });
        else if (roll < 0.41 && any) g.act({ type: "host.kick", playerId: host, payload: { playerId: any.id } });
        else if (roll < 0.5) g.act({ type: phase === "GAME_OVER" ? "host.playAgain" : "host.start", playerId: host });
        else if (roll < 0.55) g.act({ type: paused ? "host.resume" : "host.pause", playerId: host });
        else if (roll < 0.58) g.act({ type: "host.skip", playerId: host });
        else if (roll < 0.75 && any) {
          g.act({ type: "vote.cast", playerId: any.id, payload: { targetId: pick(players).id } });
        } else if (roll < 0.76) g.act({ type: "host.endVoting", playerId: host });
        else if (roll < 0.77 && any) g.act({ type: "mrwhite.guess", playerId: any.id, payload: { text: "x" } });
        else if (roll < 0.78) g.act({ type: "host.lock", playerId: host, payload: { locked: !locked } });
        else if (roll < 0.8 && any) g.act({ type: "host.transfer", playerId: host, payload: { playerId: any.id } });
        else if (roll < 0.81) {
          g.act({ type: "host.settings.update", playerId: host, payload: { requireApproval: rng() < 0.5 } });
        } else if (roll < 0.82) {
          for (const p of players) g.act({ type: "disconnect", playerId: p.id });
        } else if (roll < 0.9) g.wait(Math.floor(rng() * 20_000));
        else fire(step);

        fire(step);
        if (before !== "GAME_OVER" && g.room.phase === "GAME_OVER") finished++;
      }
    }

    expect(stuck.slice(0, 5)).toEqual([]);
    // Guards the test itself: the walk has to reach real games for the check to mean anything.
    expect(alarms).toBeGreaterThan(5_000);
    expect(finished).toBeGreaterThan(100);
  });
});
