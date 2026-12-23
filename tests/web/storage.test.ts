import { describe, test, expect, beforeEach } from "bun:test";
import {
  RESERVATION_TTL_MS,
  getReservation,
  saveReservation,
  clearReservation,
  getStoredRoomCredentials,
  setStoredRoomCredentials,
} from "../../apps/web/src/lib/storage";

function fakeStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  } as Storage;
}

const blocked = {
  get localStorage(): Storage {
    throw new Error("SecurityError");
  },
};

describe("room reservations", () => {
  beforeEach(() => {
    (globalThis as any).window = { localStorage: fakeStorage() };
  });

  test("is found by code, and as the latest one", () => {
    saveReservation({ code: "ABC234", hostToken: "t1", createdAt: 1000 });
    saveReservation({ code: "XYZ789", hostToken: "t2", createdAt: 2000 });
    expect(getReservation("abc234", 3000)?.hostToken).toBe("t1");
    expect(getReservation(undefined, 3000)?.code).toBe("XYZ789");
  });

  test("expires after two hours", () => {
    saveReservation({ code: "ABC234", hostToken: "t1", createdAt: 1000 });
    expect(RESERVATION_TTL_MS).toBe(2 * 60 * 60 * 1000);
    expect(getReservation("ABC234", 1000 + RESERVATION_TTL_MS - 1)).not.toBeNull();
    expect(getReservation("ABC234", 1000 + RESERVATION_TTL_MS)).toBeNull();
  });

  test("is gone once cleared", () => {
    saveReservation({ code: "ABC234", hostToken: "t1", createdAt: Date.now() });
    clearReservation("ABC234");
    expect(getReservation("ABC234")).toBeNull();
  });

  test("still works for this page when storage is blocked", () => {
    (globalThis as any).window = blocked;
    saveReservation({ code: "QQQ222", hostToken: "t3", createdAt: Date.now() });
    setStoredRoomCredentials("QQQ222", { playerId: "p", token: "t", savedAt: 1 });
    expect(getReservation("QQQ222")?.hostToken).toBe("t3");
    expect(getStoredRoomCredentials("QQQ222")?.playerId).toBe("p");
    clearReservation("QQQ222");
  });
});
