import { test, expect, type Page } from "./fixtures";

const API_PORT = Number(process.env.E2E_API_PORT ?? 8787);
const PHONE = { width: 390, height: 844 };
const SMALL = { width: 360, height: 640 };

/** A player with no page: a plain socket that keeps the last view it was sent. */
function bot(code: string, name: string) {
  return new Promise<{ view: () => any; close: () => void }>((resolve, reject) => {
    const socket = new WebSocket(`ws://localhost:${API_PORT}/parties/room/${code}?_pk=${crypto.randomUUID()}`);
    let view: any = null;
    socket.onopen = () =>
      socket.send(
        JSON.stringify({
          type: "hello",
          payload: { code, profile: { name, avatar: { style: "lorelei", seed: name } } },
        })
      );
    socket.onmessage = (event) => {
      const message = JSON.parse(String(event.data));
      if (message.type === "state") view = message.payload.view;
      if (message.type === "error") return reject(new Error(message.payload.code));
      resolve({ view: () => view, close: () => socket.close() });
    };
    socket.onerror = () => reject(new Error("socket failed"));
  });
}

async function host(page: Page, name = "Hostess") {
  await page.goto("/play?action=create");
  await expect(page.getByTestId("room-code")).toBeVisible();
  const code = (await page.getByTestId("room-code").textContent())!.trim();
  await page.fill("#player-name-input", name);
  await page.click('button:has-text("Go to the Room")');
  await expect(page.getByText("Players (1 /")).toBeVisible();
  return code;
}

const edit = (page: Page) => page.getByRole("button", { name: "Edit house rules" }).click();
const startButton = (page: Page) => page.getByRole("button", { name: "Start Game" });
const up = (page: Page, label: string) => page.getByRole("button", { name: `Increase ${label}`, exact: true });
const down = (page: Page, label: string) => page.getByRole("button", { name: `Decrease ${label}`, exact: true });

/** Lets strangers straight in, then fills the room. */
async function fill(page: Page, code: string, count: number) {
  await edit(page);
  const approval = page.getByRole("switch", { name: "Approve new players" });
  await approval.click();
  await expect(approval).not.toBeChecked();
  await page.getByRole("button", { name: "Done editing house rules" }).click();
  const bots = [];
  for (let i = 1; i <= count; i++) bots.push(await bot(code, `Shady Sam No ${i}`));
  await expect(page.getByText(`Players (${count + 1} /`)).toBeVisible();
  return bots;
}

/** Makes every server message arrive late, as on a slow phone connection. */
async function slowServer(page: Page, ms: number) {
  await page.routeWebSocket(/\/parties\//, (socket) => {
    const server = socket.connectToServer();
    server.onMessage((message) => setTimeout(() => socket.send(message), ms));
  });
}

test.describe("Lobby", () => {
  test("Start Game is on screen with 12 players, and the last player can be scrolled clear of it", async ({ page }) => {
    await page.setViewportSize(PHONE);
    const code = await host(page);
    const bots = await fill(page, code, 11);

    for (const size of [PHONE, SMALL]) {
      await page.setViewportSize(size);
      await page.evaluate(() => scrollTo(0, 0));
      await expect(startButton(page)).toBeInViewport({ ratio: 1 });

      const last = page.getByTestId("player-tile").last();
      await last.scrollIntoViewIfNeeded();
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await last.evaluate((el) => el.scrollIntoView({ block: "center" }));
      const tile = (await last.boundingBox())!;
      const bar = (await page.locator('[data-slot="bottom-bar"]').boundingBox())!;
      expect(tile.y + tile.height).toBeLessThanOrEqual(bar.y);
    }
    bots.forEach((b) => b.close());
  });

  test("the host is told why the game cannot start, and a guest what they are waiting for", async ({ page, browser }) => {
    const code = await host(page);
    await expect(startButton(page)).toBeDisabled();
    await expect(page.locator('[data-slot="bottom-bar"]')).toContainText("Need 4 players, you have 1.");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lobby");

    const context = await browser.newContext();
    const guest = await context.newPage();
    await guest.goto(`/r/${code}`);
    await guest.fill("#player-name-input", "Guest");
    await guest.click('button:has-text("Go to the Room")');
    await page.getByTestId("pending-request-Guest").getByRole("button", { name: "Approve", exact: true }).click();

    await expect(guest.locator('[data-slot="bottom-bar"]')).toContainText("Waiting on the host");
    await expect(guest.getByRole("heading", { name: "House rules" })).toBeVisible();
    await expect(guest.getByText("Medium words, any category")).toBeVisible();
    await expect(guest.getByRole("button", { name: "Edit house rules" })).toHaveCount(0);
    await context.close();
  });

  test("two quick taps both count, and never go past the limit", async ({ page }) => {
    await slowServer(page, 600);
    const code = await host(page);
    await edit(page);

    // Limit 12 allows 5 infiltrators: 1 Undercover is there already, so Mr. White stops at 4.
    for (let i = 0; i < 7; i++) await up(page, "Mr. White").click({ force: true });
    await expect(page.getByTestId("mr-white-count")).toHaveText("4");
    await expect(up(page, "Mr. White")).toHaveAttribute("aria-disabled", "true");
    await expect(up(page, "Undercover")).toHaveAttribute("aria-disabled", "true");
    await expect(page.getByText("A limit of 12 players allows 5 infiltrators.").first()).toBeVisible();

    // Wait out the slow replies, then ask a second client what the server holds.
    await page.waitForTimeout(2000);
    const watcher = await bot(code, "Watcher");
    await expect.poll(() => watcher.view()?.settings.mrWhiteCount).toBe(4);
    await expect(page.getByTestId("mr-white-count")).toHaveText("4");
    await expect(page.getByTestId("room-message")).toHaveCount(0);
    watcher.close();
  });

  test("several categories can be chosen in a hurry, and cleared again", async ({ page }) => {
    await slowServer(page, 600);
    const code = await host(page);
    await edit(page);
    const box = (name: string) => page.getByRole("checkbox", { name, exact: true });
    const pairs = page.getByText(/word pairs fit/);
    await expect(box("Any")).toBeChecked();
    const all = Number.parseInt((await pairs.textContent())!, 10);

    for (const name of ["Food", "Gaming", "Animals", "Funny"]) await box(name).check();
    await box("Gaming").uncheck();
    await expect(box("Any")).not.toBeChecked();
    const some = Number.parseInt((await pairs.textContent())!, 10);
    expect(some).toBeGreaterThanOrEqual(30);
    expect(some).toBeLessThan(all);

    await page.waitForTimeout(3500); // every slow reply is in by now
    const watcher = await bot(code, "Watcher");
    await expect.poll(() => watcher.view()?.settings.categories).toEqual(["Food", "Animals", "Funny"]);
    for (const name of ["Food", "Animals", "Funny"]) await expect(box(name)).toBeChecked();

    await box("Any").check();
    await expect.poll(() => watcher.view()?.settings.categories).toEqual([]);
    await expect(box("Food")).not.toBeChecked();
    watcher.close();
  });

  test("categories, player limit and timers reach the server", async ({ page }) => {
    const code = await host(page);
    await edit(page);
    await page.getByRole("checkbox", { name: "Pop culture" }).check();
    await page.getByRole("checkbox", { name: "Food" }).check();
    await up(page, "Player limit").click();
    await up(page, "Player limit").click();
    await page.getByRole("radiogroup", { name: "Voting time" }).getByRole("radio", { name: "90 s" }).click();
    await page.getByLabel("Mr. White's guess time").selectOption("60");
    await page.getByRole("radiogroup", { name: "Discussion time" }).getByRole("radio", { name: "5 min" }).click();

    const watcher = await bot(code, "Watcher");
    await expect
      .poll(() => watcher.view()?.settings)
      .toMatchObject({
        categories: ["Food", "PopCulture"],
        maxPlayers: 14,
        votingSeconds: 90,
        mrWhiteGuessSeconds: 60,
        discussionSeconds: 300,
      });
    await page.getByRole("button", { name: "Done editing house rules" }).click();
    await expect(page.getByText("Medium words: Food, Pop culture")).toBeVisible();
    await expect(page.getByText("Players (1 / 14)")).toBeVisible();
    watcher.close();
  });

  test("the player limit stops at the players already in, and says so", async ({ page }) => {
    const code = await host(page);
    const bots = await fill(page, code, 6);
    await edit(page);
    for (let i = 0; i < 12; i++) await down(page, "Player limit").click({ force: true });
    await expect(page.getByText("Players (7 / 7)")).toBeVisible();
    await expect(down(page, "Player limit")).toHaveAttribute("aria-disabled", "true");
    await expect(page.getByText("7 players are already in.")).toBeVisible();
    bots.forEach((b) => b.close());
  });

  test("several people knocking are announced, listed in full and approved at once", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const code = await host(page);
    const names = ["Bartholomew Quin", "Wilhelmina Grant", "Maximilian Stone", "Anastasia Volkov", "Ferdinand Moreau"];
    const bots = [];
    for (const name of names) bots.push(await bot(code, name));

    await expect(page.getByRole("status").filter({ hasText: "5 people are waiting to join." })).toHaveCount(1);
    const first = page.getByTestId(`pending-request-${names[0]}`);
    await expect(first.getByText(names[0])).toBeVisible();
    expect(await first.getByText(names[0]).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(first.getByRole("button", { name: "Decline" })).toHaveText("Decline");

    // Long queues are folded so the players stay within reach.
    await expect(page.getByTestId(/^pending-request-/)).toHaveCount(3);
    await page.getByRole("button", { name: "Show 2 more" }).click();
    await expect(page.getByTestId(/^pending-request-/)).toHaveCount(5);

    await page.getByRole("button", { name: "Approve all" }).click();
    await expect(page.getByText("Players (6 /")).toBeVisible();
    await expect(page.getByTestId(/^pending-request-/)).toHaveCount(0);
    bots.forEach((b) => b.close());
  });

  test("leaving asks first", async ({ page }) => {
    await host(page);
    await page.getByRole("button", { name: "Leave room" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByRole("button", { name: "Stay" }).click();
    await expect(page.getByText("Players (1 /")).toBeVisible();

    await page.getByRole("button", { name: "Leave room" }).click();
    await dialog.getByRole("button", { name: "Leave room" }).click();
    await expect(page.getByText("Players (1 /")).toHaveCount(0);
  });
});
