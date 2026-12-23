import { afterEach, describe, expect, it, vi } from "vitest";
import { runInDurableObject } from "cloudflare:test";
import {
  eventually,
  lobby,
  roomState,
  runNextAlarm,
  settle,
  startGame,
  stubFor,
  Client,
} from "./support/game";

afterEach(() => vi.useRealTimers());

const seat = async (code: string, client: Client) =>
  (await roomState(code)).players.find((p: any) => p.id === client.playerId);

/** The new socket arrives before the server notices that the old one is dead. */
async function switchNetworks(client: Client): Promise<WebSocket> {
  const old = client.ws;
  await client.rejoin();
  return old;
}

describe("PartySocket reuses its connection id when it reconnects", () => {
  it("keeps the seat when the old lobby socket closes late", async () => {
    const { code, all } = await lobby(4);
    const guest = all[2];
    const old = await switchNetworks(guest);
    old.close(1000, "");
    await settle();

    expect((await seat(code, guest)).presence).toBe("online");
    await runNextAlarm(code);
    expect((await seat(code, guest))?.status).toBe("active");
  });

  it("does not eliminate a connected voter", async () => {
    const { code, host, all } = await lobby(5);
    await startGame(host, code);
    const guest = all[3];
    const old = await switchNetworks(guest);
    old.close(1000, "");
    await settle();

    await runNextAlarm(code);
    await guest.until((view) => view.phase === "VOTING", "voting");
    guest.send({ type: "vote.cast", payload: { targetId: host.playerId } });
    await guest.until((view) => view.me.myVote === host.playerId, "vote accepted");
    await runNextAlarm(code);
    await host.until((view) => view.phase === "ELIMINATION", "verdict");
    expect((await seat(code, guest)).eliminated?.reason).not.toBe("DISCONNECTED");
  });

  it("sends the state to the new socket, not just to everyone else", async () => {
    const { all } = await lobby(4);
    const guest = all[1];
    const old = await switchNetworks(guest);
    await guest.until((view) => view.me.id === guest.playerId, "own view");
    await eventually(() => old.readyState !== WebSocket.OPEN, "old socket closed");
  });

  it("still works for sockets opened before the update", async () => {
    const { code, host, all } = await lobby(5);
    // What the previous version left attached to each socket: no socket id.
    await runInDurableObject(stubFor(code), (room: any) => {
      for (const conn of room.getConnections()) conn.setState({ playerId: conn.state.playerId });
    });

    await all[1].drop();
    expect((await seat(code, all[1])).presence).toBe("away");

    const old = await switchNetworks(all[2]);
    old.close(1000, "");
    await settle();
    expect((await seat(code, all[2])).presence).toBe("online");

    host.send({ type: "host.lock", payload: { locked: true } });
    await all[3].until((view) => view.locked, "lock reaches an old socket");
    await all[2].until((view) => view.locked, "lock reaches the new socket");
  });
});

describe("A lobby seat that timed out", () => {
  it("is handed back after a lock, without asking the host again", async () => {
    const { code, host, all } = await lobby(4);
    host.send({ type: "host.lock", payload: { locked: true } });
    await host.until((view) => view.locked, "locked");
    await all[2].drop();
    await runNextAlarm(code);
    expect(await seat(code, all[2])).toBeUndefined();

    const reply = await all[2].rejoin();
    expect(reply.type).toBe("state");
    expect(reply.payload.view.me.status).toBe("active");
  });

  it("gives an emptied room a host again", async () => {
    const { code, all } = await lobby(4);
    for (const client of all) await client.drop();
    while ((await roomState(code)).players.length > 0) await runNextAlarm(code);

    await all[2].rejoin();
    await all[0].rejoin();
    const room = await roomState(code);
    expect(room.hostId).toBe(all[2].view.me.id);
    expect(room.players.map((p: any) => p.status)).toEqual(["active", "active"]);
  });
});

describe("A kicked player", () => {
  it("is told they are banned and cannot touch anyone by naming them", async () => {
    const { code, host, all } = await lobby(4);
    const [, kicked, victim] = all;
    host.send({ type: "host.kick", payload: { playerId: kicked.playerId } });
    await eventually(() => kicked.closed, "kick");
    await settle();
    const seen = victim.messages.length;

    const again = await new Client(code, "Kicked").open();
    again.token = kicked.token;
    again.playerId = victim.playerId;
    const reply = await again.join();
    await settle();

    expect(reply).toMatchObject({ type: "error", payload: { code: "BANNED" } });
    expect(victim.messages.slice(seen)).toEqual([]);
    expect(victim.closed).toBe(false);
  });
});

describe("A browser with a stale playerId", () => {
  async function returnAs(client: Client, playerId: string | undefined) {
    const again = await new Client(client.code, client.name).open();
    again.token = client.token;
    again.playerId = playerId;
    const reply = await again.join();
    await settle();
    return { again, reply };
  }

  it("gets its own seat back and learns the right playerId", async () => {
    const { code, all } = await lobby(4);
    const { again, reply } = await returnAs(all[2], "stale-id");

    expect((await roomState(code)).players).toHaveLength(4);
    expect(reply.payload.view.me).toMatchObject({ id: all[2].playerId, status: "active" });
    // The website stores credentials only when a token comes with them.
    expect(reply.payload.token).toBe(all[2].token);
    expect(again.playerId).toBe(all[2].playerId);
  });

  it("gets its own seat even when it names someone else's", async () => {
    const { code, all } = await lobby(4);
    const [, victim, sender] = all;
    const { reply } = await returnAs(sender, victim.playerId);

    expect((await roomState(code)).players).toHaveLength(4);
    expect(reply.payload.view.me.id).toBe(sender.playerId);
    expect(victim.closed).toBe(false);
  });

  it("stays banned", async () => {
    const { code, host, all } = await lobby(4);
    host.send({ type: "host.kick", payload: { playerId: all[2].playerId } });
    await eventually(() => all[2].closed, "kick");
    const { reply } = await returnAs(all[2], "stale-id");

    expect(reply.payload.code).toBe("BANNED");
    expect((await roomState(code)).players).toHaveLength(3);
  });

  it("gets nobody's seat from an id without its token", async () => {
    const { code, all } = await lobby(4);
    const stranger = await new Client(code, "Stranger").open();
    stranger.playerId = all[2].playerId;
    await stranger.join();

    expect(stranger.view.me.id).not.toBe(all[2].playerId);
    expect(stranger.view.me.status).toBe("pending");
    expect(all[2].closed).toBe(false);
  });
});
