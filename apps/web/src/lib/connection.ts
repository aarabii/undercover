import PartySocket from "partysocket";
import {
  ServerMessageSchema,
  type ClientMessage,
} from "@game/protocol";
import type { RoomView, Settings } from "@game/types";
import { useGameStore } from "@/stores/gameStore";
import {
  getStoredRoomCredentials,
  setStoredRoomCredentials,
  clearStoredRoomCredentials,
  markSeatBanned,
  getReservation,
  clearReservation,
} from "@/lib/storage";
import { AckMonitor } from "@/lib/ackMonitor";
import { ActionOutbox, stampOf } from "@/lib/outbox";
import { serverClock } from "@/lib/serverClock";

export const HEARTBEAT_INTERVAL_MS = 25_000;
export const HOST_RETRY_MS = 3000;
export const HELLO_TIMEOUT_MS = 8000;

class ConnectionManager {
  private socket: PartySocket | null = null;
  private currentCode: string | null = null;
  private listenersAttached = false;
  private isIntentionalClose = false;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private helloTimer: ReturnType<typeof setTimeout> | null = null;
  // True from a fresh socket until the server answers hello with a state
  private awaitingState = true;
  // The vote last seen on this phone: a server that restarts may not have saved it yet
  private lastVote: { stamp: string; targetId: string } | null = null;
  private helloToken: string | undefined;
  private outbox = new ActionOutbox();
  private monitor = new AckMonitor(
    () => this.socket?.send(JSON.stringify({ type: "heartbeat" })),
    () => this.reconnect()
  );

  constructor() {
    this.setupWindowListeners();
  }

  private getWsHost(): string {
    const envHost = (import.meta.env.PUBLIC_WS_HOST as string | undefined)?.trim();
    if (envHost) {
      return envHost.replace(/^(https?|wss?):\/\//, "").replace(/\/+$/, "");
    }
    if (typeof window !== "undefined" && window.location) {
      return window.location.host;
    }
    return "localhost:8787";
  }

  private setupWindowListeners(): void {
    if (typeof window === "undefined" || this.listenersAttached) return;
    this.listenersAttached = true;

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        this.checkAlive();
      } else if (document.visibilityState === "hidden") {
        // Spec 7: Auto-hide the info card on tab blur / backgrounded
        useGameStore.getState().setInfoCardVisible(false);
      }
    });

    window.addEventListener("pageshow", (event) => {
      if (event.persisted) this.checkAlive();
    });

    window.addEventListener("online", () => this.checkAlive());

    window.addEventListener("blur", () => {
      // Spec 7: Auto-hide info card on blur
      useGameStore.getState().setInfoCardVisible(false);
    });
  }

  /** Keeps a socket that answers a heartbeat, and replaces one that doesn't. */
  private checkAlive(): void {
    if (!this.socket || this.isIntentionalClose) return;
    if (this.socket.readyState === WebSocket.OPEN) {
      this.monitor.check();
    } else if (this.socket.readyState !== WebSocket.CONNECTING) {
      this.reconnect();
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.socket?.readyState === WebSocket.OPEN) this.monitor.check();
    }, HEARTBEAT_INTERVAL_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.monitor.cancel();
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    this.clearHelloTimer();
  }

  private clearHelloTimer(): void {
    if (this.helloTimer) clearTimeout(this.helloTimer);
    this.helloTimer = null;
  }

  /**
   * Connects to a room via PartySocket and sends the hello handshake.
   */
  public connect(roomCode: string): PartySocket {
    const code = roomCode.toUpperCase().trim();

    // If already connected to this room, return existing socket
    if (this.socket && this.currentCode === code && this.socket.readyState === WebSocket.OPEN) {
      return this.socket;
    }

    // If connected to another room or socket exists, clean it up
    this.disconnect();

    this.currentCode = code;
    this.isIntentionalClose = false;
    useGameStore.getState().setConnectionStatus("connecting");
    useGameStore.setState({ error: null, refusal: null, hostNotReady: false });

    const host = this.getWsHost();

    const socket = new PartySocket({
      host,
      party: "room",
      room: code,
    });

    // A replaced socket can still report in, long after on a dead network
    const current = () => this.socket === socket;

    socket.addEventListener("open", () => {
      if (!current()) return;
      this.awaitingState = true;
      serverClock.reset();
      this.startHeartbeat();
      this.sendHello(code);
    });

    socket.addEventListener("message", (event) => {
      if (!current()) return;
      this.handleServerMessage(event.data);
    });

    socket.addEventListener("close", (_event) => {
      if (!current()) return;
      this.awaitingState = true;
      this.stopHeartbeat();
      const store = useGameStore.getState();
      // The server has to say "still setting up" again before it is shown again
      store.setHostNotReady(false);
      if (this.isIntentionalClose || store.kicked || store.replaced || store.roomClosed) {
        store.setConnectionStatus("disconnected");
      } else {
        store.setConnectionStatus("reconnecting");
      }
    });

    socket.addEventListener("error", (err) => {
      if (!current()) return;
      console.error("[PartySocket Error]", err);
    });

    this.socket = socket;
    return socket;
  }

  /**
   * Sends the initial 'hello' authentication and join message.
   */
  public sendHello(roomCode?: string): void {
    const code = (roomCode || this.currentCode)?.toUpperCase().trim();
    if (!code || !this.socket) return;

    const savedCreds = getStoredRoomCredentials(code);
    const profile = useGameStore.getState().profile;

    // Before the creator has a seat, the reservation token is what proves who they are
    this.helloToken = savedCreds?.token ?? getReservation(code)?.hostToken;

    const helloMsg: ClientMessage = {
      type: "hello",
      payload: {
        code,
        playerId: savedCreds?.playerId,
        token: this.helloToken,
        profile: {
          name: profile.name,
          avatar: profile.avatar,
        },
      },
    };

    this.send(helloMsg);

    // A socket that takes hello and says nothing is no use
    this.clearHelloTimer();
    this.helloTimer = setTimeout(() => this.reconnect(), HELLO_TIMEOUT_MS);
  }

  /**
   * Handles incoming server messages per protocol specification.
   */
  private handleServerMessage(data: unknown): void {
    if (typeof data !== "string") return;

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(data);
    } catch {
      console.error("[PartySocket] Non-JSON payload received");
      return;
    }

    const parseResult = ServerMessageSchema.safeParse(parsedJson);
    if (!parseResult.success) {
      console.error("[PartySocket] Invalid server message schema:", parseResult.error);
      return;
    }

    const message = parseResult.data;

    // Anything the server says proves the link is alive
    this.monitor.ack();
    if (message.type !== "heartbeat_ack") this.clearHelloTimer();

    const store = useGameStore.getState();

    switch (message.type) {
      case "heartbeat_ack": {
        this.flushOutbox();
        break;
      }

      case "state": {
        const { view, token } = message.payload;
        serverClock.observe(view.serverNow);
        if (this.currentCode) {
          const saved = getStoredRoomCredentials(this.currentCode);
          const seatToken =
            token ?? (saved?.playerId === view.me.id ? saved.token : this.helloToken);
          if (seatToken) {
            setStoredRoomCredentials(this.currentCode, {
              playerId: view.me.id,
              token: seatToken,
              savedAt: Date.now(),
            });
            clearReservation(this.currentCode);
          }
        }

        store.setRoomView(view as any);
        store.setConnectionStatus("connected");
        store.setHostNotReady(false);
        const reconnected = this.awaitingState;
        this.awaitingState = false;
        this.keepVote(view as any, reconnected);
        this.flushOutbox();
        break;
      }

      case "error": {
        if (this.awaitingState) this.handleHelloError(message.payload);
        else store.setError(message.payload);
        break;
      }

      case "declined": {
        store.setDeclined({
          isDeclined: true,
          reason: message.payload?.reason,
        });
        this.forgetSeat();
        break;
      }

      case "kicked": {
        store.setKicked(true);
        this.barSeat();
        break;
      }

      case "replaced": {
        store.setReplaced(true);
        this.disconnect();
        break;
      }

      case "roomClosed": {
        store.setRoomClosed(true);
        this.forgetSeat();
        break;
      }
    }
  }

  // The token stays on this phone, so the server still knows who is knocking
  private barSeat(): void {
    if (this.currentCode) markSeatBanned(this.currentCode);
    this.disconnect();
  }

  private forgetSeat(): void {
    if (this.currentCode) {
      clearStoredRoomCredentials(this.currentCode);
      clearReservation(this.currentCode);
    }
    this.disconnect();
  }

  private handleHelloError(error: { code: string; message: string }): void {
    const roomCode = this.currentCode;
    if (!roomCode) return;

    if (error.code === "HOST_NOT_READY") {
      useGameStore.getState().setHostNotReady(true);
      // Ask again on the same socket, one timer at a time
      if (this.retryTimer) clearTimeout(this.retryTimer);
      this.retryTimer = setTimeout(() => {
        if (this.socket?.readyState === WebSocket.OPEN && this.awaitingState) this.sendHello();
      }, HOST_RETRY_MS);
      return;
    }

    const isCreator = getReservation(roomCode) !== null;
    if (error.code === "ROOM_NOT_FOUND") {
      this.forgetSeat();
    } else if (error.code === "BANNED") {
      this.barSeat();
    } else {
      this.disconnect();
    }
    useGameStore.getState().refuse({ roomCode, errorCode: error.code, isCreator }, error);
  }

  /**
   * Sends a typed client message. Game actions wait for the room to be reachable:
   * PartySocket would flush its own queue ahead of hello, and the server refuses that.
   */
  public send(message: ClientMessage): void {
    if (!this.socket) {
      console.warn("[PartySocket] Cannot send message: socket not initialized");
      return;
    }
    const open = this.socket.readyState === WebSocket.OPEN;
    if (message.type === "hello" || message.type === "heartbeat" || message.type === "leave") {
      if (open) this.socket.send(JSON.stringify(message));
    } else if (open && !this.awaitingState && !this.monitor.pending) {
      this.socket.send(JSON.stringify(message));
    } else {
      this.outbox.add(message, stampOf(useGameStore.getState().roomView));
    }
  }

  private flushOutbox(): void {
    if (this.awaitingState || this.socket?.readyState !== WebSocket.OPEN) return;
    const store = useGameStore.getState();
    for (const message of this.outbox.drain(stampOf(store.roomView))) {
      // The state just applied doesn't know about this vote yet
      if (message.type === "vote.cast") store.setMyVote(message.payload.targetId);
      this.socket.send(JSON.stringify(message));
    }
  }

  /**
   * Forces a reconnection of the active socket.
   */
  public reconnect(): void {
    if (this.socket) {
      useGameStore.getState().setConnectionStatus("connecting");
      this.socket.reconnect();
    }
  }

  /**
   * Disconnects the socket intentionally.
   */
  public disconnect(): void {
    this.isIntentionalClose = true;
    this.awaitingState = true;
    this.lastVote = null;
    this.outbox.clear();
    this.stopHeartbeat();
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.currentCode = null;
    // Not left to the close event, which a socket that never got going won't send
    useGameStore.getState().setConnectionStatus("disconnected");
  }

  // --- Convenience Action Dispatchers ---

  public updateProfile(profile: { name?: string; avatar?: any }): void {
    this.send({ type: "profile.update", payload: profile });
  }

  /** Votes again if a new connection shows that the server has lost this phone's latest vote. */
  private keepVote(view: RoomView, reconnected: boolean): void {
    const stamp = stampOf(view);
    const { lastVote } = this;
    // While connected the server is right, also when it takes a vote back because the accused has left
    if (!reconnected || lastVote?.stamp !== stamp) {
      this.lastVote = view.me.myVote ? { stamp, targetId: view.me.myVote } : null;
      return;
    }
    if (view.me.myVote === lastVote.targetId) return;
    const accused = view.players.find((player) => player.id === lastVote.targetId);
    if (view.phase === "VOTING" && !view.paused && accused?.status === "active") this.castVote(lastVote.targetId);
  }

  public castVote(targetId: string): void {
    useGameStore.getState().setMyVote(targetId);
    this.send({ type: "vote.cast", payload: { targetId } });
  }

  public mrWhiteGuess(text: string): void {
    this.send({ type: "mrwhite.guess", payload: { text } });
  }

  public leave(): void {
    this.send({ type: "leave" });
    this.forgetSeat();
    useGameStore.getState().resetGame();
  }

  public hostUpdateSettings(patch: Partial<Settings>): void {
    this.send({ type: "host.settings.update", payload: patch });
  }

  public hostApprove(playerId: string): void {
    this.send({ type: "host.approve", payload: { playerId } });
  }

  public hostDecline(playerId: string): void {
    this.send({ type: "host.decline", payload: { playerId } });
  }

  public hostKick(playerId: string): void {
    this.send({ type: "host.kick", payload: { playerId } });
  }

  public hostLock(locked: boolean): void {
    this.send({ type: "host.lock", payload: { locked } });
  }

  public hostTransfer(playerId: string): void {
    this.send({ type: "host.transfer", payload: { playerId } });
  }

  public hostStart(): void {
    this.send({ type: "host.start" });
  }

  public hostPause(): void {
    this.send({ type: "host.pause" });
  }

  public hostResume(): void {
    this.send({ type: "host.resume" });
  }

  public hostSkip(): void {
    this.send({ type: "host.skip" });
  }

  public hostEndVoting(): void {
    this.send({ type: "host.endVoting" });
  }

  public hostEndGame(): void {
    this.send({ type: "host.endGame" });
  }

  public hostPlayAgain(): void {
    this.send({ type: "host.playAgain" });
  }
}

export const connection = new ConnectionManager();
