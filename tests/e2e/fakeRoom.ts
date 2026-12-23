import { expect, type Page, type WebSocketRoute } from "@playwright/test";

// A room server that says exactly what a test tells it to, so that every phase,
// crowd and failure can be put on screen without a dozen browsers.

export const NAMES = [
  "Bartholomew Long", "Bartholomew Lang", "Cara", "Deshawn", "Esmeralda", "Farid",
  "Gwendolyn-Peach", "Hana", "Ignatius Fogg", "Jo", "Krzysztof", "Lulu",
];

export const CODE = "ABC234";

type Json = Record<string, any>;

export function player(i: number, over: Json = {}): Json {
  return {
    id: `p${i}`,
    name: NAMES[i] ?? `Player ${i + 1}`,
    avatar: { style: "lorelei", seed: `seed-${i}` },
    status: "active",
    presence: "online",
    isHost: i === 0,
    ...over,
  };
}

export const roster = (count: number) => Array.from({ length: count }, (_, i) => player(i));

/** A view for the player with index `me`. 0 is the host. */
export function view(over: Json = {}, count = 4, me = 0): Json {
  const phase = over.phase ?? "DISCUSSION";
  const now = Date.now();
  const players: Json[] = over.players ?? roster(count);
  return {
    code: CODE,
    phase,
    round: 1,
    endsAt: ["LOBBY", "GAME_OVER"].includes(phase) || over.paused ? null : now + 90_000,
    paused: null,
    locked: false,
    serverNow: now,
    settings: {
      undercoverCount: 1, mrWhiteCount: 0, categories: [], difficulty: "medium", showRoles: false,
      discussionSeconds: 180, votingSeconds: 60, mrWhiteGuessSeconds: 30, requireApproval: true, maxPlayers: 20,
    },
    players,
    me: { id: `p${me}`, status: players[me]?.status ?? "active", card: { variant: "WORD_ONLY", word: "Harbour" } },
    ...(phase === "VOTING" ? { votedCount: 0, totalVoters: players.filter((p) => p.status === "active").length } : {}),
    ...over,
  };
}

export interface FakeRoom {
  /** Everything the page has sent, apart from heartbeats. */
  sent: Json[];
  push: (next: Json) => void;
  error: (code: string, message?: string) => void;
  /** Cuts the connection. `next` is what the room remembers when the page comes back. */
  drop: (next: Json) => void;
}

/** Opens the create screen and takes a seat in a room that exists only here. */
export async function openRoom(page: Page, first: Json): Promise<FakeRoom> {
  let socket: WebSocketRoute | undefined;
  let current = first;
  const send = (message: Json) => socket?.send(JSON.stringify(message));
  const room: FakeRoom = {
    sent: [],
    push: (next) => {
      current = next;
      send({ type: "state", payload: { view: current } });
    },
    error: (code, message = "Refused") => send({ type: "error", payload: { code, message } }),
    drop: (next) => {
      current = next;
      void socket?.close();
    },
  };
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  await page.route(/\/rooms(\/[A-Z0-9]{6})?$/, (route) =>
    route.fulfill({ headers: cors, json: { code: CODE, exists: true, locked: false, full: false, inGame: false } })
  );
  await page.routeWebSocket(/\/parties\/room\//, (ws) => {
    socket = ws;
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw));
      if (message.type === "heartbeat") return send({ type: "heartbeat_ack" });
      room.sent.push(message);
      if (message.type === "hello") send({ type: "state", payload: { view: current, token: "fake-token" } });
    });
  });
  await page.goto("/play?action=create");
  await page.locator("#player-name-input").fill("Tester");
  await page.getByRole("button", { name: "Go to the Room" }).click();
  await expect(page.locator("#player-name-input")).toHaveCount(0);
  return room;
}

export const types = (room: FakeRoom) => room.sent.map((m) => m.type);
