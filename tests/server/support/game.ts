// Plays the game over real WebSockets against the Worker, with a clock the test moves.
import { env, SELF, runInDurableObject, runDurableObjectAlarm } from "cloudflare:test";
import { expect, vi } from "vitest";

export const ORIGIN = "http://localhost:4321";
export const avatar = { style: "lorelei", seed: "test-seed" };

export const stubFor = (code: string) => env.Room.get(env.Room.idFromName(code));

/** Lets queued socket messages and close events reach the other side. */
export const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

export async function eventually(check: () => unknown, what: string): Promise<void> {
  // Counts attempts, not time: the tests freeze Date.
  for (let attempt = 0; attempt < 400; attempt++) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  expect.fail(`timed out waiting for ${what}`);
}

export class Client {
  ws!: WebSocket;
  messages: any[] = [];
  closed = false;
  closeCode?: number;
  playerId?: string;
  token?: string;

  constructor(
    readonly code: string,
    readonly name: string,
    // PartySocket keeps this id across reconnects, so tests must too.
    readonly partyKitId: string = crypto.randomUUID(),
  ) {}

  async open(): Promise<this> {
    const res = await SELF.fetch(`http://localhost/parties/room/${this.code}?_pk=${this.partyKitId}`, {
      headers: { Upgrade: "websocket", Origin: ORIGIN },
    });
    const ws = res.webSocket!;
    ws.accept();
    this.closed = false;
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data as string);
      this.messages.push(message);
      if (message.type === "state" && message.payload.token) {
        this.playerId = message.payload.view.me.id;
        this.token = message.payload.token;
      }
    });
    ws.addEventListener("close", (event) => {
      this.closed = true;
      this.closeCode = event.code;
    });
    this.ws = ws;
    return this;
  }

  send(message: unknown): void {
    this.ws.send(JSON.stringify(message));
  }

  hello(): void {
    this.send({
      type: "hello",
      payload: {
        code: this.code,
        playerId: this.playerId,
        token: this.token,
        profile: { name: this.name, avatar },
      },
    });
  }

  get view(): any {
    return this.messages.findLast((m) => m.type === "state")?.payload.view;
  }

  get errors(): string[] {
    return this.messages.filter((m) => m.type === "error").map((m) => m.payload.code);
  }

  async until(check: (view: any) => unknown, what: string): Promise<this> {
    await eventually(() => this.view && check(this.view), `${this.name}: ${what}`);
    return this;
  }

  /** Sends hello and waits for whatever the server answers first. */
  async join(): Promise<any> {
    this.messages = [];
    this.hello();
    await eventually(() => this.messages.length > 0, `${this.name}: reply to hello`);
    return this.messages[0];
  }

  /** A phone coming back: new socket, same credentials. */
  async rejoin(): Promise<any> {
    await this.open();
    return this.join();
  }

  async drop(): Promise<void> {
    this.ws.close(1000, "");
    await settle();
  }
}

export async function reserve(body: Record<string, unknown> = {}): Promise<string> {
  const res = await SELF.fetch("http://localhost/rooms", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: ORIGIN,
      "CF-Connecting-IP": crypto.randomUUID(),
    },
    body: JSON.stringify({ turnstileToken: "test-turnstile-token", ...body }),
  });
  expect(res.status).toBe(201);
  return ((await res.json()) as { code: string }).code;
}

/** Reserves a code of the test's choosing, for tests that drive the room directly. */
export async function reserveCode(code: string): Promise<void> {
  const res = await stubFor(code).fetch("http://internal/reserve", { method: "POST", body: "{}" });
  expect(res.status).toBe(200);
  // An unread body keeps the request open, and eviction waits for it.
  await res.text();
}

/** A lobby with the host and as many approved guests as needed to make `size`. */
export async function lobby(size: number) {
  const hostToken = crypto.randomUUID();
  const code = await reserve({ hostToken });
  const host = await new Client(code, "Host").open();
  host.token = hostToken;
  await host.join();
  const all = [host];
  for (let i = 1; i < size; i++) {
    const guest = await new Client(code, `P${i}`).open();
    await guest.join();
    await host.until(
      (view) => view.pendingRequests?.some((r: any) => r.id === guest.playerId),
      `request from P${i}`,
    );
    host.send({ type: "host.approve", payload: { playerId: guest.playerId } });
    await guest.until((view) => view.me.status === "active", "approval");
    all.push(guest);
  }
  return { code, host, all };
}

export const roomState = (code: string) =>
  runInDurableObject(stubFor(code), (room: any) => structuredClone(room.roomState));

export const alarmTime = (code: string) =>
  runInDurableObject(stubFor(code), (_room, state) => state.storage.getAlarm());

/** Closes every phone, and waits until the room has noticed each one before time moves on. */
export async function everyoneLeaves(code: string, all: { ws: WebSocket }[]): Promise<void> {
  for (const client of all) client.ws.close(1000, "");
  await eventually(
    () =>
      runInDurableObject(stubFor(code), (room: any) =>
        room.roomState.players.every((player: any) => player.presence === "away")
      ),
    "everyone to be away"
  );
  await settle();
}

/** Moves the clock to the scheduled alarm and runs it. False when none is scheduled. */
export async function runNextAlarm(code: string): Promise<boolean> {
  const due = await alarmTime(code);
  if (due === null) return false;
  if (due > Date.now()) vi.setSystemTime(due);
  await runDurableObjectAlarm(stubFor(code));
  await settle();
  return true;
}

export async function startGame(host: Client, code: string): Promise<void> {
  host.send({ type: "host.start" });
  await host.until((view) => view.phase === "ROLE_REVEAL", "role reveal");
  await runNextAlarm(code);
  await host.until((view) => view.phase === "DISCUSSION", "discussion");
}

export async function playToGameOver(size: number) {
  const game = await lobby(size);
  const { code, host, all } = game;
  await startGame(host, code);
  await runNextAlarm(code);
  await host.until((view) => view.phase === "VOTING", "voting");
  const { players } = await roomState(code);
  const undercover = players.find((p: any) => p.role === "UNDERCOVER").id;
  const bystander = players.find((p: any) => p.id !== undercover).id;
  for (const client of all) {
    const targetId = client.playerId === undercover ? bystander : undercover;
    client.send({ type: "vote.cast", payload: { targetId } });
  }
  await host.until((view) => view.phase === "ELIMINATION", "verdict");
  await runNextAlarm(code);
  await host.until((view) => view.phase === "GAME_OVER", "game over");
  return game;
}
