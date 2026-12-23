import { describe, test, expect, mock } from "bun:test";

// A socket whose events arrive whenever the test says, as they can on a dead network
class LateSocket extends EventTarget {
  static made: LateSocket[] = [];
  readyState: number = WebSocket.CONNECTING;
  sent: any[] = [];
  constructor() {
    super();
    LateSocket.made.push(this);
  }
  send(data: string) {
    this.sent.push(JSON.parse(data));
  }
  close() {
    this.readyState = WebSocket.CLOSED;
  }
  reconnect() {}
  open() {
    this.readyState = WebSocket.OPEN;
    this.dispatchEvent(new Event("open"));
  }
  emit(type: string, data?: unknown) {
    this.dispatchEvent(
      data === undefined ? new Event(type) : new MessageEvent(type, { data: JSON.stringify(data) })
    );
  }
}

mock.module("partysocket", () => ({ default: LateSocket }));
delete (globalThis as any).window;
const { connection } = await import("../../apps/web/src/lib/connection");
const { useGameStore } = await import("../../apps/web/src/stores/gameStore");

describe("a socket that has been replaced", () => {
  test("cannot disturb the new one", () => {
    connection.connect("ABC234");
    const old = LateSocket.made.at(-1)!;
    old.open();
    connection.disconnect();
    connection.connect("ABC234");
    const fresh = LateSocket.made.at(-1)!;
    fresh.open();

    useGameStore.getState().setConnectionStatus("connected");
    old.emit("close");
    expect(useGameStore.getState().connectionStatus).toBe("connected");

    old.emit("message", { type: "error", payload: { code: "ROOM_LOCKED", message: "stale" } });
    expect(useGameStore.getState().error).toBeNull();
    expect(useGameStore.getState().refusal).toBeNull();
    connection.disconnect();
  });

  test("disconnect says so even when the socket stays quiet", () => {
    connection.connect("ABC234");
    expect(useGameStore.getState().connectionStatus).toBe("connecting");
    connection.disconnect();
    expect(useGameStore.getState().connectionStatus).toBe("disconnected");
  });
});
