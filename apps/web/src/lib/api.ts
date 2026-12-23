export function getApiBaseUrl(): string {
  const rawHost =
    (import.meta.env.PUBLIC_WS_HOST as string | undefined)?.trim() ||
    (typeof window !== "undefined" ? window.location.host : "localhost:8787");
  const cleanHost = rawHost.replace(/^(https?|wss?):\/\//, "").replace(/\/+$/, "");
  // The same private ranges PartySocket treats as plain ws.
  const isLocal =
    /^(localhost|127\.0\.0\.1):/.test(cleanHost) ||
    /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(cleanHost);
  const protocol = isLocal ? "http" : "https";
  return `${protocol}://${cleanHost}`;
}

export interface RoomStatus {
  exists: boolean;
  locked?: boolean;
  full?: boolean;
  inGame?: boolean;
  error?: string;
}

export async function createRoom(
  turnstileToken: string,
  hostToken: string,
  checkBlocked = false
): Promise<{ code: string }> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}/rooms`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ turnstileToken, hostToken }),
  });

  if (!res.ok) {
    if (res.status === 403) {
      throw new Error(
        checkBlocked
          ? "The human check never loaded. An ad blocker or privacy setting may be stopping it. Allow it and try again."
          : "The bouncer isn't convinced you're human. Run the check again."
      );
    }
    if (res.status === 429) {
      throw new Error("Too many rooms from this network. Give it a minute.");
    }
    throw new Error("Couldn't start a room. The server might be taking a coffee break.");
  }

  const data = (await res.json()) as { code: string };
  return data;
}

export async function checkRoom(code: string): Promise<RoomStatus> {
  const cleanCode = code.trim().toUpperCase();
  if (cleanCode.length !== 6) {
    return { exists: false, error: "Room codes are exactly 6 characters. Count 'em up." };
  }

  const baseUrl = getApiBaseUrl();
  try {
    const res = await fetch(`${baseUrl}/rooms/${cleanCode}`);
    if (res.status === 429) {
      return { exists: false, error: "Too many tries. Wait a minute and try again." };
    }
    if (!res.ok) {
      return { exists: false, error: "Couldn't verify that room. Double-check your code." };
    }
    const data = (await res.json()) as RoomStatus;
    return data;
  } catch (err) {
    return { exists: false, error: "Connection hiccup while checking the room. Try again in a second." };
  }
}
