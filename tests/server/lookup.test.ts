import { afterEach, describe, expect, it, vi } from "vitest";
import { createExecutionContext, env, SELF } from "cloudflare:test";
import worker from "../../apps/server/src/index";
import { rowsWritten } from "./support/worker";
import { Client, ORIGIN, reserve } from "./support/game";

afterEach(() => vi.useRealTimers());

const lookup = (code: string, ip: string) =>
  SELF.fetch(`http://localhost/rooms/${code}`, {
    headers: { Origin: ORIGIN, "CF-Connecting-IP": ip },
  });

async function status(code: string, ip: string) {
  const res = await lookup(code, ip);
  await res.text();
  return res.status;
}

describe("Looking up a wrong code", () => {
  it("writes at most one row", async () => {
    expect(await status("ZZZZ22", "10.0.0.1")).toBe(200);
    expect(rowsWritten("ZZZZ22")).toBeLessThanOrEqual(1);
  });

  it("writes at most one row over a socket too", async () => {
    const lost = await new Client("ZZZZ33", "Lost").open();
    await lost.join();
    await lost.drop();
    expect(rowsWritten("ZZZZ33")).toBeLessThanOrEqual(1);
  });
});

describe("Lookup rate limit", () => {
  it("lets a whole party behind one address in", async () => {
    const code = await reserve();
    // Twenty people, each checking the code a few times while finding their way in.
    for (let i = 0; i < 80; i++) expect(await status(code, "10.0.0.20")).toBe(200);
  });

  it("stops an address that keeps guessing, without blocking others or creation", async () => {
    const statuses: number[] = [];
    while (statuses.at(-1) !== 429 && statuses.length < 250) {
      statuses.push(await status("ZZZZ44", "10.0.0.66"));
    }
    expect(statuses.at(-1)).toBe(429);
    expect(statuses.length).toBeGreaterThan(100);

    const limited = await lookup("ZZZZ44", "10.0.0.66");
    expect(limited.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    await limited.text();

    expect(await status("ZZZZ44", "10.0.0.67")).toBe(200);
    const created = await SELF.fetch("http://localhost/rooms", {
      method: "POST",
      headers: { "CF-Connecting-IP": "10.0.0.66" },
      body: JSON.stringify({ turnstileToken: "test-turnstile-token" }),
    });
    expect(created.status).toBe(201);
    await created.text();
  });

  it("gives an address without a solved bot check three rooms a minute", async () => {
    const create = async () => {
      const res = await SELF.fetch("http://localhost/rooms", {
        method: "POST",
        headers: { "CF-Connecting-IP": "10.0.0.88" },
        body: JSON.stringify({ turnstileToken: "test-turnstile-token" }),
      });
      await res.text();
      return res.status;
    };
    const statuses: number[] = [];
    while (statuses.at(-1) !== 429 && statuses.length < 20) statuses.push(await create());
    expect(statuses.at(-1)).toBe(429);
    expect(statuses.length).toBeLessThanOrEqual(7); // the limiter counts in windows, so up to twice three
  });

  it("covers new sockets, and leaves other addresses alone", async () => {
    const connect = async (ip: string) => {
      const res = await SELF.fetch("http://localhost/parties/room/ZZZZ66", {
        headers: { Upgrade: "websocket", Origin: ORIGIN, "CF-Connecting-IP": ip },
      });
      res.webSocket?.accept();
      res.webSocket?.close(1000, "");
      if (!res.webSocket) await res.text();
      return res.status;
    };
    const statuses: number[] = [];
    while (statuses.at(-1) !== 429 && statuses.length < 300) statuses.push(await connect("10.0.0.77"));
    expect(statuses.at(-1)).toBe(429);
    expect(statuses.length).toBeGreaterThan(120);
    expect(await connect("10.0.0.78")).toBe(101);
  });

  it("is not needed for plain requests to a room's address, which cost nothing", async () => {
    const res = await SELF.fetch("http://localhost/parties/room/ZZZZ77");
    expect(res.status).toBe(426);
    await res.text();
    expect(rowsWritten("ZZZZ77")).toBe(0);
  });

  it("is skipped when the bindings are missing", async () => {
    const bare = { ...env, RATE_LIMITER: undefined, LOOKUP_LIMITER: undefined };
    const ask = (path: string, init?: RequestInit) =>
      worker.fetch(new Request(`http://localhost${path}`, init), bare, createExecutionContext());

    const found = await ask("/rooms/ZZZZ55");
    expect(found.status).toBe(200);
    await found.text();
    const created = await ask("/rooms", {
      method: "POST",
      body: JSON.stringify({ turnstileToken: "test-turnstile-token" }),
    });
    expect(created.status).toBe(201);
    await created.text();
  });
});
