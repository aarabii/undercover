import { describe, expect, it } from "vitest";
import { createExecutionContext, env } from "cloudflare:test";
import worker from "../../apps/server/src/index";

async function create(
  vars: Record<string, string | undefined>,
  turnstileToken?: string,
  address: string = crypto.randomUUID(),
) {
  const res = await worker.fetch(
    new Request("http://localhost/rooms", {
      method: "POST",
      headers: { "CF-Connecting-IP": address },
      body: JSON.stringify({ turnstileToken }),
    }),
    { ...env, ...vars },
    createExecutionContext(),
  );
  await res.text();
  return res.status;
}

// "mock-" secrets accept any token without calling Cloudflare.
const secret = { TURNSTILE_SECRET: "mock-secret" };
const enforced = { ...secret, TURNSTILE_ENFORCE: "true" };

describe("TURNSTILE_ENFORCE", () => {
  it("is off by default, so the built-in test token still works", async () => {
    expect(await create(secret, "test-turnstile-token")).toBe(201);
    expect(await create({ ...secret, TURNSTILE_ENFORCE: "false" }, "test-turnstile-token")).toBe(201);
  });

  it("refuses the built-in test token when on", async () => {
    expect(await create(enforced, "test-turnstile-token")).toBe(403);
    expect(await create(enforced, "token-from-the-widget")).toBe(201);
    expect(await create(enforced)).toBe(400);
  });

  it("lets an address with solved checks open more rooms than one without", async () => {
    const open = async (token: string, address: string) => {
      const statuses = [];
      for (let i = 0; i < 8; i++) statuses.push(await create(secret, token, address));
      return statuses.filter((status) => status === 201).length;
    };
    expect(await open("token-from-the-widget", "10.0.1.1")).toBe(8);
    expect(await open("test-turnstile-token", "10.0.1.2")).toBeLessThanOrEqual(6);
  });

  it("refuses to create rooms when on without a secret", async () => {
    expect(await create({ TURNSTILE_SECRET: undefined, TURNSTILE_ENFORCE: "true" }, "x")).toBe(503);
  });
});
