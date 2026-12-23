import { createRoom } from "@/lib/api";
import { getReservation, saveReservation } from "@/lib/storage";
import { getTurnstileToken } from "@/lib/turnstile";

// Proves who reserved the room. Not randomUUID, which plain-http LAN testing lacks.
function makeHostToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Reserves a room, or returns the code this browser already holds. */
export async function reserveRoom(
  widgetContainer: HTMLElement | null,
  signal: AbortSignal
): Promise<string> {
  const held = getReservation();
  if (held) return held.code;

  const { token, blocked } = await getTurnstileToken(widgetContainer, signal);
  signal.throwIfAborted();
  const hostToken = makeHostToken();
  const { code } = await createRoom(token, hostToken, blocked);
  saveReservation({ code, hostToken, createdAt: Date.now() });
  return code;
}
