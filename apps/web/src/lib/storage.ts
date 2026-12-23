import type { AvatarConfig } from "@game/types";

export interface StoredProfile {
  name: string;
  avatar: AvatarConfig;
}

export interface RoomReservation {
  code: string;
  hostToken: string;
  createdAt: number;
}

export interface StoredRoomCredentials {
  playerId: string;
  token: string;
  savedAt: number;
  banned?: boolean;
}

const PROFILE_KEY = "uc:profile";
const ROOM_KEY_PREFIX = "uc:room:";
const RESERVATIONS_KEY = "uc:reservations";
export const RESERVATION_TTL_MS = 2 * 60 * 60 * 1000;

function isStorageAvailable(): boolean {
  try {
    // Reading the property itself throws when the browser blocks storage
    if (typeof window === "undefined" || !window.localStorage) return false;
    const testKey = "__uc_test__";
    window.localStorage.setItem(testKey, "1");
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function getStoredProfile(): StoredProfile | null {
  if (!isStorageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.name === "string" && parsed.avatar && typeof parsed.avatar.style === "string") {
      return {
        name: parsed.name.slice(0, 16),
        avatar: {
          style: parsed.avatar.style,
          seed: String(parsed.avatar.seed || "agent"),
          options: parsed.avatar.options || {},
        },
      };
    }
  } catch {
    // Graceful fallback for corrupted JSON or private browsing
  }
  return null;
}

export function setStoredProfile(profile: StoredProfile): void {
  if (!isStorageAvailable()) return;
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota or security errors
  }
}

const memory = new Map<string, string>();

function readRoomData(key: string): string | null {
  if (!isStorageAvailable()) return memory.get(key) ?? null;
  return window.localStorage.getItem(key);
}

function writeRoomData(key: string, value: string | null): void {
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  if (!isStorageAvailable()) return;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

export function getStoredRoomCredentials(code: string): StoredRoomCredentials | null {
  if (!code) return null;
  try {
    const raw = readRoomData(`${ROOM_KEY_PREFIX}${code.toUpperCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.playerId === "string" && typeof parsed.token === "string") {
      return {
        playerId: parsed.playerId,
        token: parsed.token,
        savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : Date.now(),
        ...(parsed.banned === true && { banned: true }),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function setStoredRoomCredentials(code: string, credentials: StoredRoomCredentials): void {
  if (!code) return;
  writeRoomData(`${ROOM_KEY_PREFIX}${code.toUpperCase()}`, JSON.stringify(credentials));
}

export function clearStoredRoomCredentials(code: string): void {
  if (!code) return;
  writeRoomData(`${ROOM_KEY_PREFIX}${code.toUpperCase()}`, null);
}

export function markSeatBanned(code: string): void {
  const seat = getStoredRoomCredentials(code);
  if (seat) setStoredRoomCredentials(code, { ...seat, banned: true });
}

function liveReservations(now: number): RoomReservation[] {
  try {
    const list = JSON.parse(readRoomData(RESERVATIONS_KEY) ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.filter(
      (r) =>
        typeof r?.code === "string" &&
        typeof r.hostToken === "string" &&
        now - r.createdAt < RESERVATION_TTL_MS
    );
  } catch {
    return [];
  }
}

/** The reservation for this code, or the newest one when no code is given. */
export function getReservation(code?: string, now = Date.now()): RoomReservation | null {
  const list = liveReservations(now);
  if (!code) return list.at(-1) ?? null;
  return list.find((r) => r.code === code.toUpperCase()) ?? null;
}

export function saveReservation(reservation: RoomReservation): void {
  const others = liveReservations(reservation.createdAt).filter((r) => r.code !== reservation.code);
  writeRoomData(RESERVATIONS_KEY, JSON.stringify([...others, reservation]));
}

export function clearReservation(code: string): void {
  if (!getReservation(code)) return;
  const others = liveReservations(Date.now()).filter((r) => r.code !== code.toUpperCase());
  writeRoomData(RESERVATIONS_KEY, JSON.stringify(others));
}
