import { test, expect, type Page, type Browser, type WebSocketRoute } from "./fixtures";

const ROOM_SOCKET = /\/parties\/room\//;

// Sits between the page and the real server, so a test can cut, mute or fake the connection.
class Wire {
  sockets = 0;
  sent: any[] = [];
  down = false;
  fake: ((msg: any, page: WebSocketRoute) => boolean) | null = null;
  private live: { page: WebSocketRoute; muted: boolean }[] = [];
  private held: (() => void)[] = [];

  static async attach(page: Page): Promise<Wire> {
    const wire = new Wire();
    await page.routeWebSocket(ROOM_SOCKET, (ws) => wire.handle(ws));
    return wire;
  }

  private handle(ws: WebSocketRoute) {
    this.sockets++;
    const conn = { page: ws, muted: false };
    this.live.push(conn);
    let server: WebSocketRoute | null = null;
    const queue: (string | Buffer)[] = [];
    const connect = () => {
      server = ws.connectToServer();
      server.onMessage((m) => {
        if (!conn.muted) ws.send(m);
      });
      queue.splice(0).forEach((m) => server!.send(m));
    };
    ws.onMessage((raw) => {
      const msg = JSON.parse(String(raw));
      this.sent.push(msg);
      if (conn.muted || this.fake?.(msg, ws)) return;
      if (server) server.send(raw);
      else queue.push(raw);
    });
    if (this.down) this.held.push(connect);
    else connect();
  }

  async cut() {
    this.down = true;
    await Promise.all(this.live.splice(0).map((c) => c.page.close().catch(() => {})));
  }

  restore() {
    this.down = false;
    this.held.splice(0).forEach((connect) => connect());
  }

  // The socket stays open but nothing gets through, like a phone coming back from sleep.
  mute() {
    this.live.forEach((c) => (c.muted = true));
  }

  inject(msg: unknown) {
    this.live.at(-1)!.page.send(JSON.stringify(msg));
  }

  count(type: string) {
    return this.sent.filter((m) => m.type === type).length;
  }
}

const codeDisplay = (page: Page) => page.getByTestId("room-code");

async function reserve(page: Page): Promise<string> {
  await page.goto("/play?action=create");
  await expect(codeDisplay(page)).toBeVisible();
  return (await codeDisplay(page).textContent())!.trim();
}

async function enter(page: Page, name: string) {
  await page.fill("#player-name-input", name);
  await page.click('button:has-text("Go to the Room")');
}

async function host(page: Page, name = "Boss"): Promise<string> {
  const code = await reserve(page);
  await enter(page, name);
  await expect(page.locator("text=Players (1 /")).toBeVisible();
  return code;
}

async function guest(browser: Browser, hostPage: Page, code: string, name: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const wire = await Wire.attach(page);
  await page.goto(`/r/${code}`);
  await enter(page, name);
  await expect(page.locator("text=Waiting for the host...")).toBeVisible();
  await hostPage
    .locator(`[data-testid="pending-request-${name}"] button:has-text("Approve")`)
    .click();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  return { context, page, wire };
}

const wakeFromSleep = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

test.describe("Connection and joining", () => {
  test("B1: host and guest reload into their seats, in the lobby and mid-game", async ({
    page,
    browser,
  }) => {
    const code = await host(page);
    await expect(page).toHaveURL(new RegExp(`/r/${code}$`));
    const guests = [];
    for (const name of ["G1", "G2", "G3"]) guests.push(await guest(browser, page, code, name));
    const g = guests[0].page;
    await expect(g).toHaveURL(new RegExp(`/r/${code}$`));

    for (const p of [page, g]) {
      await p.reload();
      await expect(p.locator("text=Players (4 /")).toBeVisible();
    }

    await page.click('button:has-text("Start Game")');
    for (const p of [page, g]) {
      await expect(p.locator('[data-testid="phase-bar"][data-phase="ROLE_REVEAL"]')).toBeVisible();
      await p.reload();
      await expect(p.locator('[data-testid="phase-bar"][data-phase="ROLE_REVEAL"]')).toBeVisible();
      await expect(p.locator("#player-name-input")).toHaveCount(0);
    }
    for (const x of guests) await x.context.close();
  });

  test("B1 + B9: leaving goes to the menu at /play and reserves nothing", async ({ page }) => {
    let reservations = 0;
    page.on("response", (r) => {
      if (r.status() === 201) reservations++;
    });
    await host(page);
    await page.click('button:has-text("Leave Room")');
    await page.getByRole("alertdialog").getByRole("button", { name: "Leave room" }).click();
    await expect(page.locator('button:has-text("Host a Room")')).toBeVisible();
    await expect(page).toHaveURL(/\/play$/);
    expect(reservations).toBe(1);
  });

  test("B1: kicked and closed rooms end at /play without retrying", async ({ page }) => {
    const wire = await Wire.attach(page);
    await host(page);
    wire.inject({ type: "kicked" });
    await expect(page.locator("text=Kicked from the Room")).toBeVisible();
    await expect(page).toHaveURL(/\/play$/);
    await page.click('button:has-text("Back to the Main Menu")');
    await expect(page.locator('button:has-text("Host a Room")')).toBeVisible();
    expect(wire.sockets).toBe(1);
  });

  test("B1: a refused rejoin shows why, once", async ({ page }) => {
    const wire = await Wire.attach(page);
    const code = await host(page);
    wire.fake = (msg, ws) => {
      if (msg.type !== "hello") return false;
      ws.send(
        JSON.stringify({ type: "error", payload: { code: "BANNED", message: "You are banned" } })
      );
      return true;
    };
    wire.sent.length = 0;
    await page.reload();
    await expect(page.locator("#room-code-input")).toHaveValue(code);
    await expect(page.locator("text=You're banned from this room")).toBeVisible();
    await page.waitForTimeout(4000);
    expect(wire.count("hello")).toBe(1);
  });

  test("B2: a seat holder can walk back into a locked room", async ({ page, browser }) => {
    const code = await host(page);
    const g = await guest(browser, page, code, "Keeper");
    await page.click('button:has-text("Lock Room")');
    await g.page.goto(`/play?code=${code}`);
    const join = g.page.locator('button:has-text("Go to the Room")');
    await expect(g.page.locator("text=You already have a seat")).toBeVisible();
    await expect(join).toBeEnabled();
    await join.click();
    await expect(g.page.locator("text=Players (2 /")).toBeVisible();
    await g.context.close();
  });

  test("B3: the reservation survives reload, Back and /r/CODE, and proves who the creator is", async ({
    page,
  }) => {
    const wire = await Wire.attach(page);
    const bodies: any[] = [];
    page.on("response", (r) => {
      if (r.status() === 201) bodies.push(r.request().postDataJSON());
    });
    const code = await reserve(page);
    expect(bodies[0].hostToken).toMatch(/^[0-9a-f]{32,}$/);

    await page.reload();
    await expect(codeDisplay(page)).toHaveText(code);
    await page.click('button:has-text("Back to Menu")');
    await page.click('button:has-text("Host a Room")');
    await expect(codeDisplay(page)).toHaveText(code);
    await page.goto(`/r/${code}`);
    await expect(codeDisplay(page)).toHaveText(code);
    expect(bodies).toHaveLength(1);

    await enter(page, "Boss");
    await expect(page.locator("text=Players (1 /")).toBeVisible();
    const hello = wire.sent.find((m) => m.type === "hello");
    expect(hello.payload.token).toBe(bodies[0].hostToken);
    expect(hello.payload.playerId).toBeUndefined();
    // Spent: the creator has a playerId now
    expect(await page.evaluate(() => localStorage.getItem("uc:reservations"))).toBe("[]");
  });

  test("B3: a guest waits for a slow host on one socket", async ({ page, browser }) => {
    const code = await reserve(page);
    const context = await browser.newContext();
    const g = await context.newPage();
    const wire = await Wire.attach(g);
    let hostReady = false;
    wire.fake = (msg, ws) => {
      if (msg.type !== "hello" || hostReady) return false;
      ws.send(
        JSON.stringify({ type: "error", payload: { code: "HOST_NOT_READY", message: "Not yet" } })
      );
      return true;
    };
    await g.goto(`/r/${code}`);
    await enter(g, "Early");
    await expect(g.locator("text=The host is still setting up")).toBeVisible();
    await expect.poll(() => wire.count("hello"), { timeout: 12000 }).toBeGreaterThanOrEqual(3);
    expect(wire.sockets).toBe(1);

    await enter(page, "Boss");
    hostReady = true;
    await expect(g.locator("text=Waiting for the host...")).toBeVisible();
    await context.close();
  });

  test("B3: a creator whose room is gone gets a new one in one tap", async ({ page }) => {
    const wire = await Wire.attach(page);
    let gone = true;
    wire.fake = (msg, ws) => {
      if (msg.type !== "hello" || !gone) return false;
      ws.send(
        JSON.stringify({ type: "error", payload: { code: "ROOM_NOT_FOUND", message: "Gone" } })
      );
      return true;
    };
    const first = await reserve(page);
    await enter(page, "Boss");
    const again = page.locator('button:has-text("Create a new room")');
    await expect(again).toBeVisible();
    gone = false;
    await again.click();
    await expect(codeDisplay(page)).toBeVisible();
    await expect(codeDisplay(page)).not.toHaveText(first);
    await enter(page, "Boss");
    await expect(page.locator("text=Players (1 /")).toBeVisible();
  });

  test("B3: roomClosed on rejoin ends on the notice", async ({ page }) => {
    const wire = await Wire.attach(page);
    await host(page);
    wire.fake = (msg, ws) => {
      if (msg.type !== "hello") return false;
      ws.send(JSON.stringify({ type: "roomClosed" }));
      return true;
    };
    await page.reload();
    await expect(page.locator("text=Room Dissolved")).toBeVisible();
    await expect(page).toHaveURL(/\/play$/);
  });

  test("B4: a lost connection shows after 2 seconds, with Reload after 20", async ({ page }) => {
    const wire = await Wire.attach(page);
    await host(page);
    const bar = page.getByTestId("connection-bar");
    const reload = page.getByRole("button", { name: "Reload" });

    // A blip stays invisible
    await wire.cut();
    await page.waitForTimeout(800);
    await expect(bar).toHaveCount(0);
    wire.restore();
    await page.waitForTimeout(2500);
    await expect(bar).toHaveCount(0);

    await wire.cut();
    await expect(bar).toBeVisible({ timeout: 8000 });
    await expect(reload).toHaveCount(0);
    await expect(page.getByTestId("connection-status")).toHaveText(
      "Connection lost. Reconnecting."
    );
    const barBox = (await bar.boundingBox())!;
    const lockBox = (await page.locator('button:has-text("Leave Room")').boundingBox())!;
    expect(barBox.y + barBox.height).toBeLessThan(lockBox.y);
    await expect(reload).toBeVisible({ timeout: 25000 });

    wire.restore();
    await expect(bar).toHaveCount(0, { timeout: 15000 });
  });

  test("B5: room errors stay through new states and can be dismissed", async ({ page }) => {
    const wire = await Wire.attach(page);
    await host(page);
    const message = page.getByTestId("room-message");
    wire.inject({ type: "error", payload: { code: "SAVE_FAILED", message: "disk" } });
    await expect(message).toContainText("couldn't save");
    // Any settings change makes the server push a fresh state
    await page.click('button[aria-label="Edit house rules"]');
    await page.click('button[aria-label="Increase Mr. White"]');
    await expect(page.locator('[data-testid="mr-white-count"]')).toHaveText("1");
    await page.waitForTimeout(1000);
    await expect(message).toContainText("couldn't save");
    await page.getByRole("button", { name: "Dismiss message" }).click();
    await expect(message).toHaveCount(0);

    wire.inject({ type: "error", payload: { code: "WHO_KNOWS", message: "raw internals" } });
    await expect(message).toBeVisible();
    await expect(message).not.toContainText("raw internals");
    await expect(message).toHaveCount(0, { timeout: 10000 });
  });

  test("B6: a vote tapped while reconnecting arrives after hello", async ({ page, browser }) => {
    const wire = await Wire.attach(page);
    const code = await host(page);
    const guests = [];
    for (const name of ["G1", "G2", "G3"]) guests.push(await guest(browser, page, code, name));
    await page.click('button:has-text("Start Game")');
    const voting = page.locator('[data-testid="phase-bar"][data-phase="VOTING"]');
    await expect(async () => {
      if (!(await voting.isVisible())) {
        await page.click('button:has-text("Skip Timer")', { timeout: 1000 });
      }
      await expect(voting).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15000 });

    await wire.cut();
    await expect.poll(() => wire.sockets, { timeout: 15000 }).toBeGreaterThan(1);
    wire.sent.length = 0;
    await page.locator('button[data-testid="player-tile"]', { hasText: "G1" }).click();
    await page.locator('button[data-testid="player-tile"]', { hasText: "G2" }).click();
    wire.restore();

    await expect.poll(() => wire.count("vote.cast")).toBe(1);
    expect(wire.sent.map((m) => m.type).filter((t) => t !== "heartbeat")).toEqual(["vote.cast"]);
    await expect(page.locator('[title="Your vote"]')).toHaveCount(1);
    await expect(page.locator("text=Couldn't")).toHaveCount(0);
    for (const x of guests) await x.context.close();
  });

  test("B7 + B8: waking keeps a live socket and replaces a dead one", async ({ page }) => {
    const wire = await Wire.attach(page);
    await host(page);
    const beats = wire.count("heartbeat");
    await wakeFromSleep(page);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await page.waitForTimeout(3000);
    expect(wire.count("heartbeat")).toBeGreaterThan(beats);
    expect(wire.sockets).toBe(1);

    wire.mute();
    const woke = Date.now();
    await wakeFromSleep(page);
    await expect.poll(() => wire.sockets, { timeout: 8000 }).toBe(2);
    expect(Date.now() - woke).toBeGreaterThan(1500);
    await expect(page.locator("text=Players (1 /")).toBeVisible();
  });

  test("B10 + B11: a wrong invite link can be fixed, and Enter joins", async ({
    page,
    browser,
  }) => {
    const context = await browser.newContext();
    const hostPage = await context.newPage();
    const code = await host(hostPage);

    await page.goto("/r/ZZZZZ9");
    await expect(page.locator("text=No room with that code")).toBeVisible();
    const box = page.locator("#room-code-input");
    await expect(box).toBeEnabled();
    await expect(box).toHaveAttribute("enterkeyhint", "go");
    await expect(box).toHaveAttribute("autocapitalize", "characters");
    await expect(box).toHaveAttribute("autocorrect", "off");
    await expect(page.locator("text=6-character room code")).toBeVisible();

    await box.fill(code);
    await expect(page.locator("text=Room found")).toBeVisible();
    await box.press("Enter");
    await expect(page.locator("text=Waiting for the host...")).toBeVisible();
    await context.close();
  });

  test("B11: Enter opens the room for the host", async ({ page }) => {
    await reserve(page);
    await page.fill("#player-name-input", "Boss");
    await page.press("#player-name-input", "Enter");
    await expect(page.locator("text=Players (1 /")).toBeVisible();
  });

  test("B12: the screen stays awake from role reveal to game over", async ({ page, browser }) => {
    await page.addInitScript(() => {
      const log: string[] = [];
      (window as any).wakeLog = log;
      Object.defineProperty(navigator, "wakeLock", {
        value: {
          request: async () => {
            log.push("request");
            return { release: async () => void log.push("release") };
          },
        },
      });
    });
    const log = () => page.evaluate(() => (window as any).wakeLog as string[]);

    const code = await host(page);
    const guests = [];
    for (const name of ["G1", "G2", "G3"]) guests.push(await guest(browser, page, code, name));
    expect(await log()).toEqual([]);

    await page.click('button:has-text("Start Game")');
    await expect.poll(log).toEqual(["request"]);
    await wakeFromSleep(page);
    await expect.poll(async () => (await log()).filter((e) => e === "request").length).toBe(2);

    await page.getByRole("button", { name: "Room menu" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "End game" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "End game" }).click();
    await expect.poll(async () => (await log()).at(-1)).toBe("release");
    for (const x of guests) await x.context.close();
  });

  test("B13: a refused bot check says so and can be retried", async ({ page }) => {
    let refuse = true;
    // The check itself has to load, or the message would blame an ad blocker
    await page.route("https://challenges.cloudflare.com/turnstile/**", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: "window.turnstile={render(el,o){setTimeout(()=>o.callback('t'),50);return 'w'},remove(){}}",
      })
    );
    await page.route("**/rooms", (route) =>
      refuse && route.request().method() === "POST"
        ? route.fulfill({
            status: 403,
            headers: { "Access-Control-Allow-Origin": "*" },
            json: { error: "Turnstile verification failed" },
          })
        : route.fallback()
    );
    await page.goto("/play?action=create");
    await expect(page.locator("text=you're human")).toBeVisible();
    refuse = false;
    await page.click('button:has-text("Give It Another Shot")');
    await expect(codeDisplay(page)).toBeVisible();
  });

  test("an unreachable server is said out loud, with a way back", async ({ page }) => {
    await page.routeWebSocket(ROOM_SOCKET, (ws) => void ws.close());
    for (const [start, name] of [
      ["/play?action=create", "Boss"],
      ["/play?code=ABC234", "Guest"],
    ]) {
      if (name === "Guest") {
        await page.route("**/rooms/ABC234", (route) =>
          route.fulfill({
            headers: { "Access-Control-Allow-Origin": "*" },
            json: { exists: true, locked: false, full: false, inGame: false },
          })
        );
      }
      await page.goto(start);
      await enter(page, name);
      const banner = page.locator("text=Can't reach the server");
      await expect(banner).toBeVisible();
      // Steady, not flickering between states
      await page.waitForTimeout(4000);
      await expect(banner).toBeVisible();
      await expect(page.locator('button:has-text("Still Trying")')).toBeDisabled();
      await page.click('button:has-text("Back to Menu")');
      await expect(page.locator('button:has-text("Host a Room")')).toBeVisible();
    }
  });

  test("too many lookups says so and can be retried", async ({ page }) => {
    let limited = true;
    await page.route("**/rooms/ABC234", (route) =>
      route.fulfill({
        status: limited ? 429 : 200,
        headers: { "Access-Control-Allow-Origin": "*" },
        json: limited ? { error: "Rate limit exceeded" } : { exists: true },
      })
    );
    await page.goto("/play?code=ABC234");
    await expect(page.locator("text=Too many tries. Wait a minute")).toBeVisible();
    limited = false;
    await page.click('button:has-text("Try again")');
    await expect(page.locator("text=Room found")).toBeVisible();
  });
});

test.describe("Review fixes", () => {
  test("two taps 300 ms apart on Skip Timer skip one phase", async ({ page, browser }) => {
    const code = await host(page);
    const guests = [];
    for (const name of ["G1", "G2", "G3"]) guests.push(await guest(browser, page, code, name));
    await page.click('button:has-text("Start Game")');
    const skip = page.locator('button:has-text("Skip Timer")');
    await expect(skip).toBeEnabled();
    await skip.click();
    await page.waitForTimeout(300);
    // force: tap whether or not the button is taking taps, as a thumb would
    await skip.click({ force: true });
    await expect(page.locator('button:has-text("Pause")')).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(page.locator('button:has-text("End voting")')).toHaveCount(0);
    for (const x of guests) await x.context.close();
  });

  test("a kicked player stays out of that room, and can try another", async ({ page }) => {
    const wire = await Wire.attach(page);
    const code = await host(page);
    wire.inject({ type: "kicked" });
    await page.click('button:has-text("Back to the Main Menu")');
    wire.sent.length = 0;
    await page.goto(`/r/${code}`);
    await expect(page.locator("text=You're banned from this room")).toBeVisible();
    await expect(page.locator('button:has-text("Go to the Room")')).toBeDisabled();
    await expect(page.locator("#room-code-input")).toBeEditable();
    expect(wire.count("hello")).toBe(0);
    const saved = await page.evaluate((c) => localStorage.getItem(`uc:room:${c}`), code);
    expect(JSON.parse(saved!).token).toBeTruthy();
  });

  test("with approval off, a kicked player can't walk back in", async ({ page, browser }) => {
    const code = await host(page);
    await page.getByRole("button", { name: "Edit house rules" }).click();
    const approval = page.getByRole("switch", { name: "Approve new players" });
    await approval.click();
    await expect(approval).not.toBeChecked();
    await page.getByRole("button", { name: "Done editing house rules" }).click();

    const g = await (await browser.newContext()).newPage();
    await g.goto(`/r/${code}`);
    await enter(g, "Pest");
    await expect(g.locator("text=Players (2 /")).toBeVisible();

    await page.getByRole("button", { name: /^Pest/ }).click();
    await page.click('button:has-text("Kick From Room")');
    await page.getByRole("button", { name: "Kick", exact: true }).click();
    await expect(g.locator("text=Kicked from the Room")).toBeVisible();

    await g.goto(`/r/${code}`);
    await expect(g.locator("text=You're banned from this room")).toBeVisible();
    await expect(g.locator('button:has-text("Go to the Room")')).toBeDisabled();
    await expect(page.locator("text=Players (1 /")).toBeVisible();
    await g.context().close();
  });

  test("an unanswered hello is retried on a new socket", async ({ page }) => {
    const wire = await Wire.attach(page);
    let swallowed = false;
    wire.fake = (msg) => {
      if (msg.type !== "hello" || swallowed) return false;
      return (swallowed = true);
    };
    await reserve(page);
    await enter(page, "Boss");
    await expect(page.locator("text=Players (1 /")).toBeVisible({ timeout: 15000 });
    expect(wire.sockets).toBe(2);
  });

  test("?name= in a link fills in the name", async ({ page }) => {
    await page.goto("/play?action=join&name=Linked");
    await expect(page.locator("#player-name-input")).toHaveValue("Linked");
  });

  // Both real halves: nothing about the host contract is faked here
  test("a friend who arrives before the host is let in", async ({ browser }) => {
    const hostPage = await (await browser.newContext()).newPage();
    const friend = await (await browser.newContext()).newPage();
    const code = await reserve(hostPage);
    await friend.goto(`/r/${code}`);
    await enter(friend, "FastFriend");
    await expect(friend.locator("text=The host is still setting up")).toBeVisible();

    await hostPage.goto(`/r/${code}`);
    await expect(codeDisplay(hostPage)).toHaveText(code);
    await enter(hostPage, "RealHost");
    await expect(hostPage.locator("text=Players (1 /")).toBeVisible();
    await expect(friend.locator("text=Waiting for the host...")).toBeVisible();
    await hostPage
      .locator('[data-testid="pending-request-FastFriend"] button:has-text("Approve")')
      .click();
    await expect(friend.locator("text=Players (2 /")).toBeVisible();
    await hostPage.context().close();
    await friend.context().close();
  });

  test("a dead code and a room that no longer exists", async ({ page }) => {
    await page.goto("/r/ZZZZZ9.");
    await expect(page.locator("text=No room with that code")).toBeVisible();
    await expect(page.locator("#room-code-input")).toBeEditable();

    await page.evaluate(() =>
      localStorage.setItem(
        "uc:room:YYYYY9",
        JSON.stringify({ playerId: "p", token: "t".repeat(20), savedAt: Date.now() })
      )
    );
    await page.goto("/r/YYYYY9");
    await expect(page.locator("text=Room Dissolved")).toBeVisible();
    await expect(page).toHaveURL(/\/play$/);
  });
});

// Needs a site key at build time: PUBLIC_TURNSTILE_SITEKEY=anything npx playwright test ...
test.describe("Turnstile widget", () => {
  const SCRIPT = "https://challenges.cloudflare.com/turnstile/**";

  async function tokenSent(page: Page) {
    const request = page.waitForRequest(
      (r) => r.method() === "POST" && r.url().endsWith("/rooms"),
      { timeout: 20000 }
    );
    // A hanging script holds back the load event, so don't wait for it
    await page.goto("/play?action=create", { waitUntil: "domcontentloaded" });
    return (await request).postDataJSON().turnstileToken as string;
  }

  test("sends the widget's token, and loads the script only to create", async ({ page }) => {
    let loads = 0;
    await page.route(SCRIPT, (route) => {
      loads++;
      return route.fulfill({
        contentType: "application/javascript",
        body: "window.turnstile={render(el,o){setTimeout(()=>o.callback('widget-token'),50);return 'w'},remove(){}}",
      });
    });
    await page.goto("/play?action=join");
    await expect(page.locator("#room-code-input")).toBeVisible();
    expect(loads).toBe(0);
    expect(await tokenSent(page)).toBe("widget-token");
    expect(loads).toBe(1);
  });

  test("falls back to the test token when the script is blocked", async ({ page }) => {
    await page.route(SCRIPT, (route) => route.abort());
    expect(await tokenSent(page)).toBe("test-turnstile-token");
    await expect(codeDisplay(page)).toBeVisible();
  });

  test("waits longer for a slow check once the script is in", async ({ page }) => {
    await page.route(SCRIPT, (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: "window.turnstile={render(el,o){setTimeout(()=>o.callback('slow-token'),10000);return 'w'},remove(){}}",
      })
    );
    expect(await tokenSent(page)).toBe("slow-token");
  });

  test("names the ad blocker when the server refuses a blocked check", async ({ page }) => {
    await page.route(SCRIPT, (route) => route.abort());
    await page.route("**/rooms", (route) =>
      route.fulfill({
        status: 403,
        headers: { "Access-Control-Allow-Origin": "*" },
        json: { error: "Turnstile verification failed" },
      })
    );
    await page.goto("/play?action=create");
    await expect(page.locator("text=ad blocker")).toBeVisible();
  });

  test("falls back to the test token after about 8 seconds", async ({ page }) => {
    await page.route(SCRIPT, () => new Promise(() => {}));
    const started = Date.now();
    expect(await tokenSent(page)).toBe("test-turnstile-token");
    expect(Date.now() - started).toBeGreaterThan(7500);
  });
});
