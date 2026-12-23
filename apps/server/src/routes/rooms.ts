import { TEST_TOKEN, verifyTurnstile } from "../turnstile";
import { generateRoomCode, hashToken } from "../utils";

export type Env = Cloudflare.Env & {
  RATE_LIMITER?: RateLimit;
  LOOKUP_LIMITER?: RateLimit;
  UNVERIFIED_LIMITER?: RateLimit;
  SOCKET_LIMITER?: RateLimit;
  [key: string]: unknown;
};

/**
 * Returns standard CORS headers based on request Origin and env.ALLOWED_ORIGINS.
 */
export function getCorsHeaders(request: Request, allowedOriginsStr?: string): HeadersInit {
  const origin = request.headers.get("Origin");
  const allowed = (allowedOriginsStr || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  const matchedOrigin =
    origin && (allowed.length === 0 || allowed.includes(origin)) ? origin : "*";

  return {
    "Access-Control-Allow-Origin": matchedOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
  };
}

/** On a developer's machine every browser has the same address, so some limits skip it. */
export function isLocalAddress(address: string): boolean {
  return address === "127.0.0.1" || address === "::1";
}

/** The 429 response, or null to carry on. A missing binding means no limit. */
export async function rateLimit(
  limiter: RateLimit | undefined,
  key: string,
  corsHeaders: HeadersInit
): Promise<Response | null> {
  if (!limiter || (await limiter.limit({ key })).success) return null;
  return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
    status: 429,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** Long enough to be unguessable, short enough to hash without a thought. */
function isHostToken(value: unknown): value is string {
  return typeof value === "string" && value.length >= 16 && value.length <= 128;
}

/**
 * Handles POST /rooms (Create room with Turnstile verification & rate limiting).
 */
export async function handleCreateRoom(
  request: Request,
  env: Env,
  corsHeaders: HeadersInit
): Promise<Response> {
  const clientIp = request.headers.get("CF-Connecting-IP") || "127.0.0.1";

  const limited = await rateLimit(env.RATE_LIMITER, clientIp, corsHeaders);
  if (limited) return limited;

  let body: { turnstileToken?: string; hostToken?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    // No body or invalid JSON
  }

  // Optional: the old website does not send one.
  const { hostToken } = body;
  if (hostToken !== undefined && !isHostToken(hostToken)) {
    return new Response(JSON.stringify({ error: "Invalid host token" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Turnstile verification (if secret configured, or demanded)
  const enforce = env.TURNSTILE_ENFORCE === "true";
  if (enforce && !env.TURNSTILE_SECRET) {
    console.error("TURNSTILE_ENFORCE is on but TURNSTILE_SECRET is not set");
    return new Response(JSON.stringify({ error: "Bot check is not configured" }), {
      status: 503,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  if (env.TURNSTILE_SECRET) {
    const token = body.turnstileToken;
    if (!token) {
      return new Response(
        JSON.stringify({ error: "Missing Turnstile token" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const valid = await verifyTurnstile(token, env.TURNSTILE_SECRET, clientIp, enforce);
    if (!valid) {
      return new Response(
        JSON.stringify({ error: "Turnstile verification failed" }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }
  }

  // A script that never solved the check gets fewer rooms, as each may write its share of rows
  const solved = Boolean(env.TURNSTILE_SECRET) && body.turnstileToken !== TEST_TOKEN;
  if (!solved && !isLocalAddress(clientIp)) {
    const refused = await rateLimit(env.UNVERIFIED_LIMITER, clientIp, corsHeaders);
    if (refused) return refused;
  }

  // Generate 6-character room code and reserve it
  const code = generateRoomCode();
  const id = env.Room.idFromName(code);
  const stub = env.Room.get(id);
  await stub.fetch(
    new Request("http://internal/reserve", {
      method: "POST",
      body: JSON.stringify({
        hostTokenHash: hostToken === undefined ? undefined : await hashToken(hostToken),
      }),
    }),
  );

  return new Response(JSON.stringify({ code }), {
    status: 201,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/**
 * Handles GET /rooms/:code (Pre-join room status check).
 */
export async function handleGetRoomStatus(
  request: Request,
  env: Env,
  corsHeaders: HeadersInit
): Promise<Response> {
  const url = new URL(request.url);
  const code = url.pathname.slice("/rooms/".length).toUpperCase();
  if (!code || code.length !== 6) {
    return new Response(
      JSON.stringify({ error: "Invalid room code format" }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }

  const clientIp = request.headers.get("CF-Connecting-IP") || "127.0.0.1";
  const limited = await rateLimit(env.LOOKUP_LIMITER, clientIp, corsHeaders);
  if (limited) return limited;

  const id = env.Room.idFromName(code);
  const stub = env.Room.get(id);
  const statusRes = await stub.fetch(new Request("http://internal/status"));
  const data = await statusRes.text();

  return new Response(data, {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
