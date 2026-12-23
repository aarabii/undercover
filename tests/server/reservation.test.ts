import { afterEach, describe, expect, it, vi } from "vitest";
import { evictDurableObject, runInDurableObject, SELF } from "cloudflare:test";
import { hashToken } from "../../apps/server/src/utils";
import { rowsWritten } from "./support/worker";
import {
  alarmTime,
  avatar,
  Client,
  ORIGIN,
  reserve,
  roomState,
  runNextAlarm,
  settle,
  stubFor,
} from "./support/game";

afterEach(() => vi.useRealTimers());

const HOST_TOKEN = "3f0c9a52-6f0e-4f55-9d6b-0a6b3c1e8d11";

async function creator(code: string, token = HOST_TOKEN): Promise<Client> {
  const client = await new Client(code, "Creator").open();
  client.token = token;
  return client;
}

const storedRow = (code: string) =>
  runInDurableObject(stubFor(code), (_room, state) =>
    state.storage.sql.exec("SELECT * FROM room_state WHERE id = 1").one(),
  );

describe("A reserved code with a host token", () => {
  it("keeps only the hash", async () => {
    const code = await reserve({ hostToken: HOST_TOKEN });
    const row = await storedRow(code);
    expect(row.host_token_hash).toBe(await hashToken(HOST_TOKEN));
    expect(JSON.stringify(row)).not.toContain(HOST_TOKEN);
  });

  it("asks everyone else to wait until the creator is in", async () => {
    const code = await reserve({ hostToken: HOST_TOKEN });
    const written = rowsWritten(code);
    const friend = await new Client(code, "Fast friend").open();
    const reply = await friend.join();
    expect(reply).toMatchObject({ type: "error", payload: { code: "HOST_NOT_READY" } });
    expect(await roomState(code)).toBeNull();
    expect(rowsWritten(code)).toBe(written);

    const host = await creator(code);
    await host.join();
    expect(host.view.players).toMatchObject([{ name: "Creator", isHost: true }]);
    await friend.join();
    expect(friend.view.me.status).toBe("pending");
  });

  it("survives a waiting friend giving up, and still expires", async () => {
    const code = await reserve({ hostToken: HOST_TOKEN });
    const expiry = await alarmTime(code);
    const friend = await new Client(code, "Fast friend").open();
    await friend.join();
    await friend.drop();
    expect(await alarmTime(code)).toBe(expiry);

    await runNextAlarm(code);
    expect(await alarmTime(code)).toBeNull();
    await evictDurableObject(stubFor(code));
    const status = await SELF.fetch(`http://localhost/rooms/${code}`);
    expect(await status.json()).toMatchObject({ exists: false });
  });

  it("is remembered while the room sleeps", async () => {
    const code = await reserve({ hostToken: HOST_TOKEN });
    await evictDurableObject(stubFor(code));
    const friend = await new Client(code, "Fast friend").open();
    expect((await friend.join()).payload.code).toBe("HOST_NOT_READY");
  });

  it("makes two tabs of the creator the same player", async () => {
    const code = await reserve({ hostToken: HOST_TOKEN });
    const first = await creator(code);
    const second = await creator(code);
    await first.join();
    await second.join();
    await settle();

    const { players } = await roomState(code);
    expect(players).toHaveLength(1);
    expect(second.view.me.id).toBe(players[0].id);
    expect(first.messages.some((m) => m.type === "replaced")).toBe(true);
  });

  it("is rejected when the host token is not usable", async () => {
    for (const hostToken of ["", 7, "x".repeat(300)]) {
      const res = await SELF.fetch("http://localhost/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: ORIGIN },
        body: JSON.stringify({ turnstileToken: "test-turnstile-token", hostToken }),
      });
      expect(res.status).toBe(400);
    }
  });
});

describe("A reservation without a host token, as the old website makes it", () => {
  it("goes to whoever connects first", async () => {
    const code = await reserve();
    const first = await new Client(code, "Anyone").open();
    await first.join();
    expect(first.view.players).toMatchObject([{ isHost: true }]);
  });
});

/** The table exactly as the previous version created it. */
async function seedOldTable(code: string, state: string | null, reservedUntil: number | null) {
  await runInDurableObject(stubFor(code), (_room, ctx) => {
    ctx.storage.sql.exec(`
      CREATE TABLE room_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        code TEXT NOT NULL,
        state TEXT,
        rng_seed INTEGER NOT NULL,
        reserved_until INTEGER,
        updated_at INTEGER NOT NULL
      );
    `);
    ctx.storage.sql.exec(
      "INSERT INTO room_state VALUES (1, ?, ?, 1, ?, ?)",
      code,
      state,
      reservedUntil,
      Date.now(),
    );
  });
  await evictDurableObject(stubFor(code));
}

describe("Tables made by the previous version", () => {
  it("still open a reserved room", async () => {
    await seedOldTable("OLDRES", null, Date.now() + 60_000);
    const host = await new Client("OLDRES", "Host").open();
    await host.join();
    expect(host.view.players).toMatchObject([{ isHost: true }]);
    expect((await storedRow("OLDRES")).state).toContain("Host");
  });

  it("still load and save a running room", async () => {
    const token = "old-room-token";
    const player = {
      id: "oldhost1",
      tokenHash: await hashToken(token),
      name: "Veteran",
      avatar,
      status: "active",
      presence: "away",
      joinedAt: Date.now(),
      lastSeenAt: Date.now(),
      disconnectedAt: Date.now(),
    };
    const room = {
      code: "OLDRUN",
      createdAt: Date.now(),
      hostId: player.id,
      locked: true,
      bannedTokenHashes: [],
      settings: { undercoverCount: 1, mrWhiteCount: 0, requireApproval: true, maxPlayers: 12 },
      players: [player],
      phase: "LOBBY",
      round: 0,
      endsAt: null,
      paused: null,
      usedPairIds: [],
    };
    await seedOldTable("OLDRUN", JSON.stringify(room), null);

    const veteran = await new Client("OLDRUN", "Veteran").open();
    veteran.playerId = player.id;
    veteran.token = token;
    await veteran.join();
    expect(veteran.view.players).toMatchObject([{ id: player.id, presence: "online" }]);
    expect((await storedRow("OLDRUN")).state).toContain('"presence":"online"');
  });
});

describe("A code nobody reserved", () => {
  it("cannot be turned into a room", async () => {
    const stranger = await new Client("NOBODY", "Mallory").open();
    const reply = await stranger.join();
    expect(reply).toMatchObject({ type: "error", payload: { code: "ROOM_NOT_FOUND" } });
    expect(await roomState("NOBODY")).toBeNull();
  });

  it("tells a returning player that their room has closed", async () => {
    const ghost = await new Client("GONE22", "Ghost").open();
    ghost.playerId = "oldplayer";
    ghost.token = "old-token";
    expect(await ghost.join()).toEqual({ type: "roomClosed" });
    expect(await roomState("GONE22")).toBeNull();
  });
});

describe("Reservation lifetime", () => {
  const minutes = (n: number) => vi.setSystemTime(Date.now() + n * 60_000);

  it("waits an hour for a slow host", async () => {
    const code = await reserve({ hostToken: HOST_TOKEN });
    minutes(60);
    const host = await creator(code);
    await host.join();
    expect(host.view.players).toMatchObject([{ isHost: true }]);
  });

  it("ends after two hours, even before the cleanup alarm has run", async () => {
    const code = await reserve();
    minutes(121);
    const late = await new Client(code, "Late").open();
    expect((await late.join()).payload.code).toBe("ROOM_NOT_FOUND");
  });
});

describe("A reserve request from the previous Worker version", () => {
  // While a deploy rolls out, the old Worker can still call the new Durable Object.
  it.each([
    ["no body", undefined],
    ["an unreadable body", "not json"],
    ["a null body", "null"],
  ])("reserves without a host token when it has %s", async (name, body) => {
    const code = `OLDW${name.length}`;
    const res = await stubFor(code).fetch("http://internal/reserve", { method: "POST", body });
    expect(res.status).toBe(200);
    await res.text();

    const first = await new Client(code, "Anyone").open();
    await first.join();
    expect(first.view.players).toMatchObject([{ isHost: true }]);
  });
});

describe("The host's id", () => {
  it("is made by the server, whatever the creator sends", async () => {
    const code = await reserve();
    const host = await new Client(code, "Host").open();
    host.playerId = "constructor";
    await host.join();

    const room = await roomState(code);
    expect(room.hostId).not.toBe("constructor");
    expect(room.players).toMatchObject([{ id: room.hostId }]);
    expect(host.playerId).toBe(room.hostId);
  });
});
