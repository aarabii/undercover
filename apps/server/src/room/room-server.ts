import {
  Server,
  type Connection,
  type ConnectionContext,
} from "partyserver";
import {
  ClientMessageSchema,
  ClientMessageType,
  type ClientMessage,
  type ServerMessage,
} from "@game/protocol";
import {
  reduce,
  viewFor,
  nextAlarm,
  getNextAlarmTime,
  findSeat,
  stillSeated,
  type Room as RoomState,
  type EngineContext,
  type EngineEffect,
  type Action,
  type ReduceResult,
} from "@game/engine";
import { ServerWordBank } from "../words";
import { cryptoRandom, generateSeed } from "../prng";
import { RoomStorage, type RoomMeta } from "../storage";
import { generateShortId, hashToken } from "../utils";
import {
  MAX_MESSAGE_BYTES,
  IDLE_CLEANUP_MS,
  RESERVED_CODE_EXPIRY_MS,
  ALARM_EARLY_TOLERANCE_MS,
  MESSAGE_BURST,
  SAVE_RETRY_MS,
  RETURN_GRACE_MS,
  WRITE_BURST,
  WRITE_REFILL_MS,
  SAVE_DELAY_MS,
} from "../constants";

declare const WebSocketRequestResponsePair: any;

export type Env = Cloudflare.Env & {
  RATE_LIMITER?: RateLimit;
  LOOKUP_LIMITER?: RateLimit;
  UNVERIFIED_LIMITER?: RateLimit;
  SOCKET_LIMITER?: RateLimit;
  [key: string]: unknown;
};

export interface ConnectionState {
  playerId: string;
  /** Missing on sockets opened before this field existed. */
  socketId?: string;
}

type Socket = Connection<ConnectionState>;

// Never compare conn.id: PartySocket reuses it when it reconnects, so the dead
// socket and its replacement share one.
const isSameSocket = (a: Socket, b: Socket): boolean =>
  a === b || (a.state?.socketId !== undefined && a.state.socketId === b.state?.socketId);

function identify(conn: Socket, playerId: string): void {
  conn.setState({ playerId, socketId: crypto.randomUUID() });
}

/** When players were last heard from is not worth a row. */
const CLOCKS = ["lastSeenAt", "lastActiveAt"];
/** These can wait to be saved together. Who is here and which phase it is cannot. */
const DETAILS = [...CLOCKS, "votes", "settings", "name", "avatar"];

function sameExcept(keys: string[], a: RoomState | null, b: RoomState): boolean {
  const ignore = (key: string, value: unknown) => (keys.includes(key) ? undefined : value);
  return a !== null && JSON.stringify(a, ignore) === JSON.stringify(b, ignore);
}

export class Room extends Server<Env> {
  static options = {
    hibernate: true,
  };

  storage: RoomStorage;
  private currentAlarmTime: number | null = null;
  private alarmSynced = false;
  /** When an empty room may be deleted. Forgotten on restart, which only deletes it sooner. */
  private idleDeadline?: number;
  /** The last deadline an alarm arrived early for, and how often it has. */
  private early = { deadline: 0, times: 0 };
  private allowances = new WeakMap<Socket, { left: number; at: number }>();
  /**
   * What this room may still write. Only a flood runs out, and then saves wait and merge.
   * It is saved with the room, or a flood would only have to let the room sleep for a moment.
   */
  private rows = { left: WRITE_BURST, at: Date.now() };
  /** A write was put off and must follow, even if nobody is left to see it. */
  private postponed = false;
  private alarmOwed = false;
  /** Running only while a save or an alarm is owed. */
  private retryTimer?: ReturnType<typeof setTimeout>;
  private retryAt = 0;
  private retryMs = SAVE_RETRY_MS;
  private saveDelayMs = SAVE_DELAY_MS;

  roomState: RoomState | null = null;
  rngSeed: number = 0;
  rng: () => number = cryptoRandom;
  wordBank: ServerWordBank = new ServerWordBank();
  reservedUntil?: number;
  /** Only the holder of this reserved code's host token may open the room. */
  hostTokenHash?: string;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.storage = new RoomStorage(this.ctx.storage);

    // Edge Heartbeat Offloading (Cloudflare WebSocket auto-response)
    if (
      typeof (this.ctx as any)?.setWebSocketAutoResponse === "function" &&
      typeof WebSocketRequestResponsePair !== "undefined"
    ) {
      (this.ctx as any).setWebSocketAutoResponse(
        new WebSocketRequestResponsePair(
          JSON.stringify({ type: "heartbeat" }),
          JSON.stringify({ type: "heartbeat_ack" }),
        ),
      );
    }
  }

  /**
   * Loaded once when the Durable Object starts or wakes from hibernation.
   */
  async onStart(): Promise<void> {
    if (!this.storage) {
      this.storage = new RoomStorage(this.ctx.storage);
    }
    const persisted = await this.storage.loadRoom(this.ctx.storage.sql);
    if (persisted) {
      this.roomState = persisted.room;
      this.rngSeed = persisted.rngSeed;
      this.reservedUntil = persisted.reservedUntil;
      this.hostTokenHash = persisted.hostTokenHash;
      this.rows = { left: persisted.rowsLeft ?? WRITE_BURST, at: persisted.savedAt ?? Date.now() };
      this.rng = cryptoRandom;
    } else {
      this.rngSeed = generateSeed();
      this.rng = cryptoRandom;
      this.roomState = null;
    }
    this.currentAlarmTime = null;
    this.alarmSynced = false;
    await this.releaseGhosts();
  }

  /**
   * A restart or a protocol error loses sockets without onClose. Their players
   * would stay online for ever, and an empty room would keep playing itself.
   */
  private async releaseGhosts(): Promise<void> {
    if (!this.roomState) return;
    const connected = new Set(
      Array.from(this.getConnections<ConnectionState>(), (conn) => conn.state?.playerId),
    );
    const ghosts = this.roomState.players.filter(
      (p) => p.presence === "online" && !connected.has(p.id),
    );
    if (ghosts.length === 0) return;

    // Phones take a few seconds to come back after a restart. A vote that ended
    // meanwhile would throw everybody out of the game.
    let start = this.roomState;
    if (start.phase === "VOTING" && !start.paused && start.endsAt) {
      start = { ...start, endsAt: Math.max(start.endsAt, Date.now() + RETURN_GRACE_MS) };
    }
    const ctx = this.getEngineContext();
    const state = ghosts.reduce(
      (room, p) => reduce(room, { type: "disconnect", playerId: p.id }, ctx).state,
      start,
    );
    await this.applyEngineResult({ state });
  }

  /**
   * Creates an EngineContext instance injecting cryptographically random RNG,
   * fresh timestamp, collision-free ID generator, and WordBank.
   */
  getEngineContext(): EngineContext {
    return {
      now: Date.now(),
      rng: cryptoRandom,
      newId: () =>
        generateShortId(this.roomState?.players.map((p) => p.id) ?? []),
      words: this.wordBank,
    };
  }

  /** Writes the room to SQLite at once. */
  async persistState(): Promise<void> {
    await this.storage.saveRoom(this.roomState, true, this.roomMeta());
  }

  /**
   * Flushes dirty room snapshot to SQLite storage if marked dirty.
   * A failed write stays marked, so the next save tries it again.
   */
  async flushIfDirty(): Promise<void> {
    try {
      await this.writeOwed();
      this.restIfSaved();
    } catch (err) {
      console.error("Room could not be saved", err);
      this.scheduleRetry();
    }
  }

  private restIfSaved(): void {
    if (!this.storage.isDirty() && !this.alarmOwed) this.stopRetrying();
  }

  private async writeOwed(): Promise<void> {
    if (!this.storage.isDirty() || !this.takeRow()) return;
    await this.storage.flushIfDirty(this.roomState, this.roomMeta());
  }

  /** Takes one row from the room's allowance, or puts the write off until there is one. */
  private takeRow(): boolean {
    const now = Date.now();
    const refill = Math.max(0, now - this.rows.at) / WRITE_REFILL_MS;
    this.rows = { left: Math.min(WRITE_BURST, this.rows.left + refill), at: now };
    if (this.rows.left < 1) {
      this.postpone();
      return false;
    }
    this.rows.left -= 1;
    return true;
  }

  /** Comes back when there is a row to spend, or when the next step is due if that is sooner. */
  private postpone(): void {
    const due = this.roomState && nextAlarm(this.roomState);
    const nextRow = (1 - this.rows.left) * WRITE_REFILL_MS;
    this.writeWithin(Math.max(1000, due ? Math.min(nextRow, due - Date.now()) : nextRow));
  }

  /** Never later than already promised, or steady messages would put it off for ever. */
  private writeWithin(ms: number): void {
    this.postponed = true;
    if (this.retryTimer === undefined || Date.now() + ms < this.retryAt) this.retryIn(ms);
  }

  private retryIn(ms: number): void {
    clearTimeout(this.retryTimer);
    this.retryAt = Date.now() + ms;
    this.retryTimer = setTimeout(() => void this.retryOwed(), ms);
  }

  private scheduleRetry(): void {
    if (this.retryTimer === undefined && this.stepAwaited()) this.retryIn(this.retryMs);
  }

  /** Is a timed step coming that somebody is there to see? If not, the object may sleep. */
  private stepAwaited(): boolean {
    return (
      this.roomState !== null &&
      nextAlarm(this.roomState) !== null &&
      Array.from(this.getConnections()).length > 0
    );
  }

  private stopRetrying(): void {
    clearTimeout(this.retryTimer);
    this.retryTimer = undefined;
    this.postponed = false;
  }

  /**
   * Stands in for the alarm while writes are refused or put off. The pending timer
   * also stops the room hibernating, which would reload the last state saved.
   */
  private async retryOwed(): Promise<void> {
    this.retryTimer = undefined;
    const promised = this.postponed;
    this.postponed = false;
    if (!this.roomState || !(promised || this.stepAwaited())) return;
    try {
      const due = nextAlarm(this.roomState);
      if (due !== null && Date.now() >= due) {
        const tick = { type: "tick", now: Date.now() } as const;
        await this.applyEngineResult(reduce(this.roomState, tick, this.getEngineContext()));
        return;
      }
      await this.writeOwed();
      await this.syncAlarm();
    } catch (err) {
      // The first time only: later tries are nobody's news
      if (promised) {
        console.error("Room could not be saved", err);
        this.reportSaveFailure([]);
      }
      this.scheduleRetry();
    }
  }

  private roomMeta(): RoomMeta {
    return {
      code: this.name,
      rngSeed: this.rngSeed,
      reservedUntil: this.reservedUntil,
      hostTokenHash: this.hostTokenHash,
      rowsLeft: this.rows.left,
    };
  }

  /**
   * Commits an engine result: updates roomState, persists state, synchronizes alarm,
   * executes side-effects, and broadcasts views to connected players.
   */
  async applyEngineResult(
    result: ReduceResult,
    freshTokenRecipient?: { playerId: string; token: string },
    excludeConn?: Socket,
  ): Promise<{ alarmStored: boolean }> {
    const before = this.roomState;
    const changed = !sameExcept(CLOCKS, before, result.state);
    if (changed) this.storage.markDirty();
    this.roomState = result.state;

    // Players must see the game move on even when storage refuses the write. The
    // alarm is tried separately, since one can fail without the other.
    const failures: unknown[] = [];
    try {
      if (changed && sameExcept(DETAILS, before, result.state)) this.writeWithin(this.saveDelayMs);
      // With no news, a save that is already promised can stay where it is
      else if (changed || !this.postponed) await this.writeOwed();
    } catch (err) {
      failures.push(err);
    }
    let alarmStored = true;
    try {
      await this.syncAlarm(result.alarmAt);
    } catch (err) {
      alarmStored = false;
      failures.push(err);
    }

    const closed = this.executeEffects(result.effects, excludeConn);
    this.broadcastViews(freshTokenRecipient, closed);
    if (failures.length > 0) {
      console.error("Room could not be saved", ...failures);
      this.reportSaveFailure(closed);
      this.scheduleRetry();
    } else {
      this.restIfSaved();
    }
    return { alarmStored };
  }

  /** Sent after the state, because the browser clears errors when a state arrives. */
  private reportSaveFailure(exclude: Socket[]): void {
    const message = JSON.stringify({
      type: "error",
      payload: { code: "SAVE_FAILED", message: "The server cannot save this game right now" },
    } satisfies ServerMessage);
    for (const conn of this.getConnections<ConnectionState>()) {
      if (!conn.state?.playerId || exclude.some((other) => isSameSocket(other, conn))) continue;
      conn.send(message);
    }
  }

  /**
   * Synchronizes Durable Object alarm time with in-memory caching to avoid
   * redundant storage writes when the target delta is under 1,000ms.
   */
  async syncAlarm(alarmAt?: number | null): Promise<void> {
    let targetTime: number | null = null;

    if (typeof alarmAt === "number") {
      targetTime = alarmAt;
    } else if (alarmAt === null || alarmAt === undefined) {
      if (alarmAt === undefined && this.roomState) {
        targetTime = nextAlarm(this.roomState);
      }
      if (targetTime === null) {
        const hasConnections = Array.from(this.getConnections()).length > 0;
        if (!hasConnections && this.roomState) {
          targetTime = this.idleDeadline = Date.now() + IDLE_CLEANUP_MS;
        } else if (this.reservedUntil && !this.roomState) {
          targetTime = this.reservedUntil;
        }
      }
    }

    this.alarmOwed = false;
    if (!this.alarmSynced) {
      this.alarmSynced = true;
      if (this.currentAlarmTime === null && typeof this.ctx.storage.getAlarm === "function") {
        this.currentAlarmTime = await this.ctx.storage.getAlarm();
      }
    }

    if (targetTime !== null) {
      if (
        this.currentAlarmTime !== null &&
        Math.abs(targetTime - this.currentAlarmTime) < 1000
      ) {
        return;
      }
      if (!this.takeRow()) {
        this.alarmOwed = true;
        return;
      }
      await this.ctx.storage.setAlarm(targetTime);
      this.currentAlarmTime = targetTime;
    } else {
      // One that is left behind does no harm: it finds nothing due
      if (this.currentAlarmTime !== null && this.takeRow()) {
        await this.ctx.storage.deleteAlarm();
        this.currentAlarmTime = null;
      }
    }
  }

  /**
   * Sets or updates the Durable Object alarm to the earliest scheduled deadline.
   */
  async updateAlarm(alarmAt?: number | null): Promise<void> {
    await this.syncAlarm(alarmAt);
  }

  /**
   * Sends personalized, sanitized RoomViews to all connected players.
   * Views differ per player and guarantee zero leakage of secret words or roles.
   */
  broadcastViews(
    freshTokenRecipient?: { playerId: string; token: string },
    exclude: Socket[] = [],
  ): void {
    if (!this.roomState) return;
    const now = Date.now();
    for (const conn of this.getConnections<ConnectionState>()) {
      if (exclude.some((other) => isSameSocket(other, conn))) continue;
      const pid = conn.state?.playerId;
      if (!pid) continue;
      const view = viewFor(this.roomState, pid, now);
      const token =
        freshTokenRecipient && freshTokenRecipient.playerId === pid
          ? freshTokenRecipient.token
          : undefined;
      const msg: ServerMessage = {
        type: "state",
        payload: {
          view,
          token,
        },
      };
      conn.send(JSON.stringify(msg));
    }
  }

  /**
   * Executes engine effects (send, close). Returns the sockets that were closed.
   */
  executeEffects(effects: EngineEffect[] = [], excludeConn?: Socket): Socket[] {
    const closed: Socket[] = [];
    const skipped = (conn: Socket) =>
      (excludeConn !== undefined && isSameSocket(conn, excludeConn)) ||
      closed.some((other) => isSameSocket(other, conn));

    for (const effect of effects) {
      const playerId = effect.type === "send" ? effect.to : effect.playerId;
      for (const conn of this.getConnections<ConnectionState>()) {
        if (conn.state?.playerId !== playerId || skipped(conn)) continue;
        if (effect.type === "send") {
          conn.send(JSON.stringify(effect.message));
        } else {
          closed.push(conn);
          conn.close(1000, effect.reason ?? "closed");
        }
      }
    }
    return closed;
  }

  /**
   * Alarm handler for phase transitions, disconnect timers, and cleanup.
   * An alarm can run early or be delivered twice, so it acts only on what is due.
   */
  async onAlarm(): Promise<void> {
    await this.releaseGhosts();
    this.currentAlarmTime = null;
    this.alarmSynced = true;
    const now = Date.now();
    const notYet = (deadline: number) => deadline - now > ALARM_EARLY_TOLERANCE_MS;

    // 1. Reserved code expiry (the host never connected)
    if (!this.roomState) {
      if (!this.reservedUntil) return;
      if (notYet(this.reservedUntil)) return this.rescheduleEarly(this.reservedUntil);
      await this.deleteRoom();
      return;
    }

    const due = nextAlarm(this.roomState);

    // 2. Idle room cleanup: 30 minutes after all sockets closed and no engine timers pending
    if (due === null) {
      if (Array.from(this.getConnections()).length > 0) return;
      if (this.idleDeadline && notYet(this.idleDeadline)) {
        return this.rescheduleEarly(this.idleDeadline);
      }
      await this.deleteRoom();
      return;
    }

    if (notYet(due)) return this.rescheduleEarly(due);
    const tickAt = Math.max(now, due);

    // Refresh active socket timestamps
    for (const conn of this.getConnections<ConnectionState>()) {
      const pid = conn.state?.playerId;
      if (pid) {
        const player = this.roomState.players.find((p) => p.id === pid);
        if (player && player.presence === "online") {
          player.lastActiveAt = tickAt;
          player.lastSeenAt = tickAt;
        }
      }
    }

    // 3. Process engine tick for phase changes and disconnect grace
    const result = reduce(this.roomState, { type: "tick", now: tickAt }, this.getEngineContext());
    const { alarmStored } = await this.applyEngineResult(result);
    // Without an alarm nothing would move the game on. Throwing makes the runtime retry.
    if (!alarmStored) throw new Error("The next alarm could not be stored");
  }

  /**
   * If the clock that fires alarms runs ahead of ours, an alarm set for the deadline
   * fires again at once. Repeats are set 1, 2, 4... seconds after it instead.
   */
  private rescheduleEarly(deadline: number): Promise<void> {
    const times = this.early.deadline === deadline ? this.early.times + 1 : 0;
    this.early = { deadline, times };
    return this.syncAlarm(times === 0 ? deadline : deadline + 1000 * 2 ** (times - 1));
  }

  private async deleteRoom(): Promise<void> {
    this.stopRetrying();
    await this.ctx.storage.deleteAll();
    await this.ctx.storage.deleteAlarm();
    this.currentAlarmTime = null;
    this.roomState = null;
    this.reservedUntil = undefined;
    this.hostTokenHash = undefined;
  }

  onConnect(_conn: Connection<ConnectionState>, _ctx: ConnectionContext) {
    // Protocol requires 'hello' carrying credentials before joining room
  }

  async onMessage(
    conn: Connection<ConnectionState>,
    message: string | ArrayBuffer,
  ): Promise<void> {
    // A kicked or flooding client may ignore the close frame and keep sending.
    if (conn.readyState === WebSocket.CLOSING || conn.readyState === WebSocket.CLOSED) return;
    if (!this.spendAllowance(conn)) {
      conn.close(1008, "Too many messages");
      return;
    }

    // 1. Enforce strict 2 KB size limit before processing/parsing
    const byteLength =
      typeof message === "string"
        ? new TextEncoder().encode(message).byteLength
        : message.byteLength;

    if (byteLength > MAX_MESSAGE_BYTES) {
      conn.send(
        JSON.stringify({
          type: "error",
          payload: {
            code: "MESSAGE_TOO_LARGE",
            message: "Incoming message exceeds 2 KB limit",
          },
        } satisfies ServerMessage),
      );
      return;
    }

    if (typeof message !== "string") {
      conn.send(
        JSON.stringify({
          type: "error",
          payload: {
            code: "INVALID_FORMAT",
            message: "Binary messages are not supported",
          },
        } satisfies ServerMessage),
      );
      return;
    }

    // 2. Parse JSON
    let raw: unknown;
    try {
      raw = JSON.parse(message);
    } catch {
      conn.send(
        JSON.stringify({
          type: "error",
          payload: { code: "BAD_JSON", message: "Malformed JSON payload" },
        } satisfies ServerMessage),
      );
      return;
    }

    // 3. Validate with Zod schema BEFORE touching state
    const parsed = ClientMessageSchema.safeParse(raw);
    if (!parsed.success) {
      conn.send(
        JSON.stringify({
          type: "error",
          payload: {
            code: "INVALID_MESSAGE",
            message: "Message validation failed",
          },
        } satisfies ServerMessage),
      );
      return;
    }

    const clientMsg: ClientMessage = parsed.data;

    // Fast-Path Client Heartbeats
    if (clientMsg.type === ClientMessageType.HEARTBEAT) {
      const senderPlayerId = conn.state?.playerId;
      if (senderPlayerId && this.roomState) {
        const player = this.roomState.players.find((p) => p.id === senderPlayerId);
        if (player) {
          const now = Date.now();
          player.lastActiveAt = now;
          player.lastSeenAt = now;
          if (player.presence === "away" || (player as any).connected === false) {
            player.presence = "online";
            player.disconnectedAt = undefined;
            if ((player as any).connected === false) {
              (player as any).connected = true;
            }
            this.storage.markDirty();
          }
        }
      }
      return;
    }

    // 4. Handle 'hello' message (room join / reconnect)
    if (clientMsg.type === "hello") {
      const { playerId, token, profile } = clientMsg.payload;

      let rawToken = token;
      if (!rawToken) {
        rawToken = crypto.randomUUID();
      }
      const tokenHash = await hashToken(rawToken);

      // First player connecting initializes the room as host
      if (!this.roomState) {
        // Only POST /rooms can bring a code to life, or its rate limit means nothing.
        if (!this.reservedUntil || Date.now() >= this.reservedUntil) {
          conn.send(
            JSON.stringify(
              (playerId
                ? { type: "roomClosed" }
                : {
                    type: "error",
                    payload: { code: "ROOM_NOT_FOUND", message: "No room has this code" },
                  }) satisfies ServerMessage,
            ),
          );
          return;
        }

        if (this.hostTokenHash && tokenHash !== this.hostTokenHash) {
          conn.send(
            JSON.stringify({
              type: "error",
              payload: { code: "HOST_NOT_READY", message: "The host is still setting up" },
            } satisfies ServerMessage),
          );
          return;
        }

        // Never the sender's: ids are used as keys, and are ours to choose.
        const hostId = generateShortId([]);
        const ctx = this.getEngineContext();
        const result = reduce(
          null as any,
          {
            type: "createRoom",
            payload: {
              code: this.name,
              hostId,
              hostTokenHash: tokenHash,
              hostProfile: profile,
              createdAt: ctx.now,
            },
          },
          ctx,
        );

        this.reservedUntil = undefined;
        this.hostTokenHash = undefined;
        identify(conn, hostId);
        await this.applyEngineResult(result, {
          playerId: hostId,
          token: rawToken,
        });
        return;
      }

      // Existing room: check if reconnecting player
      const ctx = this.getEngineContext();
      const existingPlayer = findSeat(this.roomState.players, tokenHash, playerId);

      const result = reduce(
        this.roomState,
        {
          type: "hello",
          playerId,
          tokenHash,
          payload: clientMsg.payload,
        },
        ctx,
      );

      if (result.error) {
        conn.send(
          JSON.stringify({
            type: "error",
            payload: result.error,
          } satisfies ServerMessage),
        );
        this.executeEffects(result.effects, conn);
        return;
      }

      const joinedPlayer = findSeat(result.state.players, tokenHash, playerId);
      const isFirstJoin = !existingPlayer && Boolean(joinedPlayer);

      const previousId = conn.state?.playerId;
      if (joinedPlayer) {
        identify(conn, joinedPlayer.id);
      }

      // One socket speaks for one player: whoever it was before has left it.
      let { state } = result;
      if (previousId && previousId !== joinedPlayer?.id && !this.hasSocket(previousId, conn)) {
        state = reduce(state, { type: "disconnect", playerId: previousId }, ctx).state;
      }

      await this.applyEngineResult(
        { ...result, state, alarmAt: nextAlarm(state) },
        // A browser with a missing or stale playerId saves the right one only
        // when its token comes back with it.
        joinedPlayer && (isFirstJoin || joinedPlayer.id !== playerId)
          ? { playerId: joinedPlayer.id, token: rawToken }
          : undefined,
        conn,
      );
      return;
    }

    // 5. All other actions require authenticated connection (with playerId)
    const senderPlayerId = conn.state?.playerId;
    if (!senderPlayerId) {
      conn.send(
        JSON.stringify({
          type: "error",
          payload: {
            code: "UNAUTHENTICATED",
            message: "Must send hello before executing actions",
          },
        } satisfies ServerMessage),
      );
      return;
    }

    if (!this.roomState) {
      conn.send(
        JSON.stringify({
          type: "error",
          payload: {
            code: "ROOM_NOT_FOUND",
            message: "Room not initialized",
          },
        } satisfies ServerMessage),
      );
      return;
    }

    // 6. Route action to engine with sender playerId injected
    let action: Action;
    if (clientMsg.type === "leave") {
      action = { type: "leave", playerId: senderPlayerId };
    } else {
      if (clientMsg.type === "host.start") {
        this.rngSeed = generateSeed();
      }
      action = {
        ...clientMsg,
        playerId: senderPlayerId,
      } as Action;
    }

    const ctx = this.getEngineContext();
    const result = reduce(this.roomState, action, ctx);

    if (result.error) {
      conn.send(
        JSON.stringify({
          type: "error",
          payload: result.error,
        } satisfies ServerMessage),
      );
      this.executeEffects(result.effects);
      return;
    }

    if (action.type === "leave" && this.strandsWaiting(result.state)) {
      await this.closeRoom(conn);
      return;
    }

    await this.applyEngineResult(result);
  }

  private spendAllowance(conn: Socket): boolean {
    const now = Date.now();
    const last = this.allowances.get(conn) ?? { left: MESSAGE_BURST, at: now };
    const left = Math.min(MESSAGE_BURST, last.left + (now - last.at) / 1000);
    this.allowances.set(conn, { left: left - 1, at: now });
    return left >= 1;
  }

  private hasSocket(playerId: string, except: Socket): boolean {
    return Array.from(this.getConnections<ConnectionState>()).some(
      (c) => !isSameSocket(c, except) && c.state?.playerId === playerId,
    );
  }

  /** Only join requests are left, and nobody who could ever answer them. */
  private strandsWaiting(room: RoomState): boolean {
    const seated = stillSeated(room.players);
    return (
      seated.length > 0 &&
      seated.every((p) => p.status === "pending") &&
      !room.approvedTokenHashes?.length
    );
  }

  private async closeRoom(leaver: Socket): Promise<void> {
    for (const conn of this.getConnections<ConnectionState>()) {
      if (isSameSocket(conn, leaver)) conn.close(1000, "left");
      else if (conn.state?.playerId) conn.send(JSON.stringify({ type: "roomClosed" }));
    }
    await this.deleteRoom();
  }

  /** A socket that breaks this way never reports a close. */
  async onError(conn: Connection<ConnectionState>, error: unknown): Promise<void> {
    console.error("Socket failed", error);
    await this.onClose(conn);
  }

  async onClose(conn: Connection<ConnectionState>): Promise<void> {
    // Without a room there is nothing to save, and an idle alarm would replace the
    // one that expires the reservation.
    if (!this.roomState) return;

    const playerId = conn.state?.playerId;
    if (playerId) {
      // Check if player still has another active connection open (multi-tab)
      if (!this.hasSocket(playerId, conn)) {
        const ctx = this.getEngineContext();
        const result = reduce(
          this.roomState,
          { type: "disconnect", playerId },
          ctx,
        );
        // A leave or kick has already saved: then there is nothing new to write.
        if (result.state !== this.roomState) {
          await this.applyEngineResult(result);
        } else {
          await this.flushIfDirty();
        }
      } else {
        await this.flushIfDirty();
      }
    } else {
      await this.flushIfDirty();
    }

    // Check if room is now empty of all connections
    const remaining = Array.from(this.getConnections<ConnectionState>()).filter(
      (c) => !isSameSocket(c, conn),
    );
    if (remaining.length === 0) {
      await this.flushIfDirty();
      const idleAt = (this.idleDeadline = Date.now() + IDLE_CLEANUP_MS);
      const next = nextAlarm(this.roomState);
      const earliest = next !== null ? Math.min(next, idleAt) : idleAt;
      await this.syncAlarm(earliest);
    }
  }

  /**
   * Internal HTTP router for reservation and status queries.
   */
  async onRequest(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/reserve" && request.method === "POST") {
      // The previous Worker version sends no body, and may still call during a deploy.
      const body = (await request.json().catch(() => null)) as { hostTokenHash?: string } | null;
      const hostTokenHash = body?.hostTokenHash;
      this.reservedUntil = Date.now() + RESERVED_CODE_EXPIRY_MS;
      this.hostTokenHash = hostTokenHash;
      await this.persistState();
      if (
        !this.currentAlarmTime ||
        this.reservedUntil < this.currentAlarmTime - 1000
      ) {
        await this.syncAlarm(this.reservedUntil);
      }
      return new Response(JSON.stringify({ reserved: true, code: this.name }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (url.pathname === "/status" && request.method === "GET") {
      const isReserved = this.reservedUntil && Date.now() < this.reservedUntil;
      if (!this.roomState && !isReserved) {
        return new Response(
          JSON.stringify({
            exists: false,
            locked: false,
            full: false,
            inGame: false,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (!this.roomState && isReserved) {
        return new Response(
          JSON.stringify({
            exists: true,
            locked: false,
            full: false,
            inGame: false,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      const admittedCount = this.roomState!.players.filter(
        (p) => p.status !== "pending",
      ).length;
      return new Response(
        JSON.stringify({
          exists: true,
          locked: this.roomState!.locked,
          full: admittedCount >= this.roomState!.settings.maxPlayers,
          inGame: this.roomState!.phase !== "LOBBY",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    return new Response("Not Found", { status: 404 });
  }
}

export { Room as RoomServer, nextAlarm, getNextAlarmTime };
