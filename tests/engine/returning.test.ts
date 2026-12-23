import { describe, expect, it } from "bun:test";
import type { Player, Room } from "@game/types";
import { reduce, type Action } from "../../packages/engine/src";
import { createMockContext } from "./test-utils";

const START = 1_710_000_000_000;
const avatar = { style: "lorelei", seed: "x" };

function seat(token: string, over: Partial<Player> = {}): Player {
  return {
    id: `id-${token}`,
    tokenHash: token,
    name: token,
    avatar,
    status: "active",
    presence: "online",
    joinedAt: START,
    lastSeenAt: START,
    ...over,
  };
}

function lobby(players: Player[], over: Partial<Room> = {}): Room {
  const created = reduce(
    null as unknown as Room,
    {
      type: "createRoom",
      payload: { code: "ABCDEF", hostId: "id-host", hostTokenHash: "host", hostProfile: { name: "host", avatar } },
    },
    createMockContext(),
  ).state;
  return { ...created, players, ...over };
}

const away = { presence: "away" as const, disconnectedAt: START };
const later = createMockContext({ now: START + 20_000 });
const apply = (room: Room, action: Action) => reduce(room, action, later).state;
const hello = (room: Room, token: string, playerId?: string) =>
  reduce(
    room,
    { type: "hello", tokenHash: token, playerId, payload: { code: "ABCDEF", profile: { name: token, avatar } } },
    later,
  );
const find = (room: Room, token: string) => room.players.find((p) => p.tokenHash === token);
const expire = (room: Room) => apply(room, { type: "tick", now: START + 20_000 });

describe("Returning after the lobby timeout", () => {
  it("needs no new approval, even when the room is locked", () => {
    const room = expire(lobby([seat("host"), seat("friend", away)], { locked: true }));
    expect(find(room, "friend")).toBeUndefined();

    const back = hello(room, "friend", "id-friend");
    expect(back.error).toBeUndefined();
    expect(find(back.state, "friend")!.status).toBe("active");
    expect(back.state.hostId).toBe("id-host");
  });

  it("makes the first one back the host when everyone dropped", () => {
    let room = expire(lobby([seat("host", away), seat("a", away), seat("b", away)]));
    expect(room.players).toHaveLength(0);

    room = hello(room, "a", "id-a").state;
    expect(room.hostId).toBe(find(room, "a")!.id);
    room = hello(room, "host", "id-host").state;
    expect(find(room, "host")!.status).toBe("active");
    expect(room.hostId).toBe(find(room, "a")!.id);
  });

  it("gives the role to a player who still has a seat if the host's has gone", () => {
    const hostLeftFirst = lobby([
      seat("host", away),
      seat("a", { presence: "away", disconnectedAt: START + 10_000 }),
    ]);
    const room = apply(hostLeftFirst, { type: "tick", now: START + 16_000 });
    expect(room.players.map((p) => p.tokenHash)).toEqual(["a"]);

    expect(hello(room, "a", "id-a").state.hostId).toBe("id-a");
  });

  it("does not let a stranger in or make them host", () => {
    const empty = expire(lobby([seat("host", away)]));
    const room = hello(empty, "stranger").state;
    expect(find(room, "stranger")!.status).toBe("pending");
    expect(room.hostId).not.toBe(find(room, "stranger")!.id);
  });

  it("does not remember someone who was never approved", () => {
    const room = expire(lobby([seat("host"), seat("x", { ...away, status: "pending" })]));
    expect(find(hello(room, "x").state, "x")!.status).toBe("pending");
  });

  it("waits for the next game if one has started", () => {
    let room = expire(lobby([seat("host"), seat("friend", away)]));
    room = { ...room, phase: "DISCUSSION" };
    expect(find(hello(room, "friend").state, "friend")!.status).toBe("waiting");
  });

  it("keeps kicked players out", () => {
    let room = lobby([seat("host"), seat("friend", away)]);
    room = expire(room);
    room = hello(room, "friend").state;
    room = apply(room, {
      type: "host.kick",
      playerId: "id-host",
      payload: { playerId: find(room, "friend")!.id },
    });
    expect(hello(room, "friend").error?.code).toBe("BANNED");
  });

  it("does not remember a player who left on purpose", () => {
    const room = apply(lobby([seat("host"), seat("friend")], { locked: true }), {
      type: "leave",
      playerId: "id-friend",
    });
    expect(hello(room, "friend").error?.code).toBe("ROOM_LOCKED");
  });
});

describe("What is remembered", () => {
  it("is capped, keeping the latest", () => {
    const crowd = Array.from({ length: 45 }, (_, i) => seat(`p${i}`, away));
    const room = expire(lobby(crowd));
    expect(room.approvedTokenHashes).toHaveLength(40);
    expect(room.approvedTokenHashes!.at(-1)).toBe("p44");
  });
});

describe("Leaving while still waiting for approval", () => {
  it("removes the request, even during a game", () => {
    const room = lobby([seat("host"), seat("knock", { status: "pending" })], { phase: "DISCUSSION" });
    const after = apply(room, { type: "leave", playerId: "id-knock" });
    expect(after.players.map((p) => p.tokenHash)).toEqual(["host"]);
  });
});

describe("Coming back after leaving on purpose", () => {
  const playing = () =>
    lobby([seat("host"), seat("a"), seat("b"), seat("c"), seat("d")].map((p, i) => ({
      ...p,
      role: i === 1 ? ("UNDERCOVER" as const) : ("CIVILIAN" as const),
      word: "Tea",
    })), { phase: "DISCUSSION", round: 1, endsAt: START + 60_000, locked: true });
  const leave = (room: Room, id: string) => apply(room, { type: "leave", playerId: id });

  it("takes a new request, so a locked room stays locked", () => {
    const room = leave(playing(), "id-d");
    expect(room.players.find((p) => p.id === "id-d")!.eliminated?.reason).toBe("LEFT");
    expect(hello(room, "d", "id-d").error?.code).toBe("ROOM_LOCKED");

    const unlocked = hello({ ...room, locked: false }, "d", "id-d").state;
    expect(find(unlocked, "d")!.status).toBe("pending");
  });

  it("is not made easier by the next lobby", () => {
    const ended = apply(leave(playing(), "id-d"), { type: "host.endGame", playerId: "id-host" });
    expect(ended.players.map((p) => p.id)).toEqual(["id-host", "id-a", "id-b", "id-c"]);
    expect(expire(ended).approvedTokenHashes ?? []).toEqual([]);
    expect(hello(ended, "d", "id-d").error?.code).toBe("ROOM_LOCKED");
  });
});

describe("Join requests", () => {
  const strangers = (count: number, over: Partial<Player> = {}) =>
    Array.from({ length: count }, (_, i) => seat(`s${i}`, { status: "pending", ...over }));

  it("stop at 20, without touching those already waiting", () => {
    const room = lobby([seat("host"), ...strangers(20)]);
    const refused = hello(room, "late");
    expect(refused.error?.code).toBe("ROOM_FULL");
    expect(refused.state).toBe(room);
    expect(hello(room, "s3", "id-s3").error).toBeUndefined();
  });

  it("make room again when the people behind them have gone", () => {
    const room = lobby([seat("host"), ...strangers(20, away)], { phase: "DISCUSSION" });
    const { state, error } = hello(room, "late");
    expect(error).toBeUndefined();
    expect(state.players.map((p) => p.name)).toEqual(["host", "late"]);
  });

  it("do not count against friends who need no approval", () => {
    const base = lobby([seat("host"), ...strangers(20)]);
    const open = { ...base, settings: { ...base.settings, requireApproval: false } };
    expect(find(hello(open, "friend").state, "friend")!.status).toBe("active");
  });
});
