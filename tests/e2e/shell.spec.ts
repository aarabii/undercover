import { test, expect, type Page } from "./fixtures";

const h1 = (page: Page) => page.locator("#play-main h1, #play-main [role=heading][aria-level='1']");

async function reserve(page: Page) {
  await page.goto("/play?action=create");
  await expect(page.getByTestId("room-code")).toBeVisible();
  return (await page.getByTestId("room-code").textContent())!.trim();
}

async function host(page: Page) {
  const code = await reserve(page);
  await page.fill("#player-name-input", "Boss");
  await page.press("#player-name-input", "Enter");
  await expect(page.locator("text=Players (1 /")).toBeVisible();
  return code;
}

test.describe("Shell, menu and forms", () => {
  test("a render error shows the crash screen, and the menu still works", async ({ page }) => {
    await page.route(/\/components\/room\/CreateFlow\.tsx/, (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: "export default function CreateFlow() { throw new Error('boom'); }",
      })
    );
    await page.goto("/play");
    await page.getByRole("button", { name: "Host a Room" }).click();
    await expect(page.getByRole("heading", { name: "The case file caught fire" })).toBeFocused();
    await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();
    await page.getByRole("link", { name: "Back to menu" }).click();
    await expect(page.getByRole("button", { name: "Host a Room" })).toBeVisible();
  });

  test("each screen has one heading, and a new screen takes focus", async ({ page }) => {
    await page.goto("/play");
    await expect(h1(page)).toHaveCount(1);
    // Arriving on the page is not a screen change
    await expect(h1(page)).not.toBeFocused();

    await page.getByRole("button", { name: "Host a Room" }).press("Enter");
    await expect(page.getByTestId("room-code")).toBeVisible();
    await expect(h1(page)).toHaveText("Host a room");
    await expect(h1(page)).toBeFocused();
    await expect(h1(page)).toHaveCSS("outline-style", "none");

    // Typing changes data, not the screen
    await page.locator("#player-name-input").pressSequentially("x");
    await expect(page.locator("#player-name-input")).toBeFocused();

    await page.getByRole("button", { name: "Back to Menu" }).press("Enter");
    await expect(h1(page)).toBeFocused();
    await page.getByRole("button", { name: "Join Room by Code" }).press("Enter");
    await expect(h1(page)).toHaveText("Join a room");
    await expect(h1(page)).toBeFocused();
    await expect(h1(page)).toHaveCount(1);
  });

  test("the rejoin screen has a heading", async ({ page }) => {
    const code = await host(page);
    await page.routeWebSocket(/\/parties\/room\//, () => {});
    await page.reload();
    await expect(page.getByText(`ROOM: ${code}`)).toBeVisible();
    await expect(h1(page)).toHaveText("Getting you back in...");
  });

  test("errors sit with the field they are about", async ({ page }) => {
    await page.goto("/r/ZZZZZ9");
    const box = page.locator("#room-code-input");
    await expect(box).toHaveAttribute("aria-invalid", "true");
    await expect(box).toHaveAccessibleDescription(/No room with that code/);

    const name = page.locator("#player-name-input");
    await name.fill("");
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveAccessibleDescription("Enter a codename to continue.");
    await name.fill("Ann");
    await expect(name).not.toHaveAttribute("aria-invalid", "true");
  });

  test("the main button is on screen on a 390x844 phone", async ({ page, browser }) => {
    await page.setViewportSize({ width: 390, height: 664 }); // with the browser's own bars showing
    const code = await reserve(page);
    await expect(page.getByRole("button", { name: "Go to the Room" })).toBeInViewport({ ratio: 1 });
    await page.fill("#player-name-input", "Boss");
    await page.press("#player-name-input", "Enter");
    await expect(page.locator("text=Players (1 /")).toBeVisible();

    const context = await browser.newContext({ viewport: { width: 390, height: 664 } });
    const guest = await context.newPage();
    await guest.goto(`/r/${code}`);
    await expect(guest.getByText("Room found")).toBeVisible();
    await expect(guest.getByRole("button", { name: "Go to the Room" })).toBeInViewport({ ratio: 1 });
    await context.close();
  });

  test("a host on a 320x568 phone meets the button before the invite card", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await reserve(page);
    await expect(page.getByRole("button", { name: "Go to the Room" })).toBeInViewport({ ratio: 1 });
  });

  test("a friend with a link on a 320x568 phone sees the button at once", async ({ page, browser }) => {
    const code = await host(page);
    const friend = await (await browser.newContext({ viewport: { width: 320, height: 568 } })).newPage();
    await friend.goto(`/r/${code}`);
    const join = friend.getByRole("button", { name: "Go to the Room" });
    await expect(join).toBeEnabled();
    await expect(join).toBeInViewport({ ratio: 1 });
    // and it doesn't hide the field a keyboard user moves to
    const dice = friend.getByRole("button", { name: "Roll a random codename" });
    await friend.getByLabel("Codename", { exact: true }).focus();
    await friend.keyboard.press("Tab");
    await expect(dice).toBeFocused();
    await expect
      .poll(() =>
        dice.evaluate((el) => {
          const box = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
        })
      )
      .toBe(true);
    await friend.context().close();
  });

  test("typing a name replaces the random one", async ({ page }) => {
    await page.goto("/play?action=join");
    const name = page.getByLabel("Codename", { exact: true });
    await expect(name).not.toHaveValue("");
    await name.click();
    await expect.poll(() => name.evaluate((el: HTMLInputElement) => el.selectionEnd! - el.selectionStart!)).toBeGreaterThan(0);
    await page.keyboard.type("Ben");
    await expect(name).toHaveValue("Ben");

    // Moving straight on must not be undone by the selecting
    const next = page.getByRole("button", { name: "Roll a random codename" });
    await name.evaluate((el: HTMLInputElement) => {
      el.blur();
      el.focus();
      (el.parentElement!.querySelector("button") as HTMLButtonElement).focus();
    });
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await expect(next).toBeFocused();
  });

  test("the window that lost the seat can take it back", async ({ page, context }) => {
    const code = await host(page);
    const second = await context.newPage();
    await second.goto(`/r/${code}`);
    await expect(second.getByRole("button", { name: "Start Game" })).toBeVisible();
    await page.getByRole("link", { name: "Play Here Instead" }).click();
    await expect(page.getByRole("button", { name: "Start Game" })).toBeVisible();
    await expect(second.getByRole("link", { name: "Play Here Instead" })).toBeVisible();
  });

  test("closing the avatar picker without saving forgets the pick", async ({ page }) => {
    await page.goto("/play?action=join");
    const tile = page.getByTestId("player-tile");
    const preview = page.getByRole("img", { name: "Avatar preview" });
    await tile.click();
    const saved = await preview.getAttribute("src");
    await page.getByRole("radio", { name: "Micah" }).click();
    await expect.poll(() => preview.getAttribute("src")).not.toBe(saved);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await tile.click();
    await expect(page.getByRole("radio", { name: "Lorelei" })).toBeChecked();
    await expect.poll(() => preview.getAttribute("src")).toBe(saved);
  });

  test("long dialogs scroll with the keyboard as soon as they open", async ({ page }) => {
    const scrolled = () => page.locator("[data-scroll-body]").evaluate((el) => el.scrollTop);
    await page.goto("/");
    for (const name of [/Rules/, /Updates/]) {
      // A tap before the island has loaded does nothing, so try again.
      await expect(async () => {
        await page.getByRole("button", { name }).first().click();
        await expect(page.getByRole("dialog")).toBeVisible({ timeout: 500 });
      }).toPass();
      await expect(page.locator("[data-scroll-body]")).toBeFocused();
      expect(await scrolled()).toBe(0);
      // Chrome drops a key pressed in the first frames of the opening animation.
      await expect(async () => {
        await page.keyboard.press("PageDown");
        await expect.poll(scrolled, { timeout: 1000 }).toBeGreaterThan(100);
      }).toPass();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  });

  test("the patch notes unfold old releases by keyboard, and fit very large text", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/");
    const drawer = page.getByRole("dialog");
    await expect(async () => {
      await page.getByRole("button", { name: /Updates/ }).click();
      await expect(drawer).toBeVisible({ timeout: 500 });
    }).toPass();
    const hidden = () => drawer.evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(await hidden()).toBe(0);

    const old = drawer.locator("summary").first();
    await old.focus();
    await page.keyboard.press("Enter");
    await expect(drawer.locator("details").first()).toHaveAttribute("open", "");
    expect(await hidden()).toBe(0);

    await page.addStyleTag({ content: "html { font-size: 32px }" });
    for (const part of [drawer, drawer.locator("[data-scroll-body]")]) {
      await expect.poll(() => part.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    }
    const close = drawer.getByRole("button", { name: "Understood, Case Closed" });
    await close.scrollIntoViewIfNeeded();
    await expect(close).toBeInViewport({ ratio: 0.9 });
    await close.click();
    await expect(drawer).toHaveCount(0);
  });

  test("the landing page has no tiny text or tap targets, down to 320 px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/");
    await expect(page.locator("footer").getByRole("button", { name: /Updates/ })).toBeVisible();
    const found = await page.evaluate(() => {
      const seen = (el: Element) => el.getClientRects().length > 0 && !el.closest(".sr-only");
      const small = [...document.body.querySelectorAll("*")].filter(
        (el) =>
          seen(el) &&
          [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim()) &&
          parseFloat(getComputedStyle(el).fontSize) < 12
      );
      const short = [...document.querySelectorAll("a, button")].filter(
        (el) => seen(el) && el.getBoundingClientRect().height < 24
      );
      return {
        small: small.map((el) => el.textContent),
        short: short.map((el) => el.textContent),
        sideways: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(found).toEqual({ small: [], short: [], sideways: 0 });
  });

  test("messages stay readable and announced while a dialog is open", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    let drop: (() => void) | undefined;
    await page.routeWebSocket(/\/parties\/room\//, (ws) => {
      const server = ws.connectToServer();
      server.onMessage((m) => ws.send(m));
      ws.onMessage((m) => server.send(m));
      drop = () => ws.send(JSON.stringify({ type: "error", payload: { code: "SAVE_FAILED", message: "" } }));
    });
    await host(page);
    await page.getByRole("button", { name: /Rules/ }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    drop!();
    const message = page.getByTestId("room-message");
    await expect(message).toBeVisible();

    // Not hidden from screen readers, and nothing painted over it
    expect(await message.evaluate((el) => el.closest("[aria-hidden=true]"))).toBeNull();
    const onTop = () =>
      message.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.left + 20, r.top + r.height / 2));
      });
    expect(await onTop()).toBe(true);
    const bar = (await message.boundingBox())!;
    await expect.poll(async () => (await dialog.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height);

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(message).toBeVisible();
    expect(await onTop()).toBe(true);
  });
});
