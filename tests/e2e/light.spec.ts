import { test, expect, type Page } from "./fixtures";
import { openRoom, view } from "./fakeRoom";

const mood = (page: Page) => page.evaluate(() => document.documentElement.dataset.mood ?? "none");
const pointerGlow = (page: Page) => page.locator(".ambient-pointer");

test.describe("The light behind the page", () => {
  test("follows the phase of the game", async ({ page }) => {
    const room = await openRoom(page, view({ phase: "LOBBY", round: 0 }));
    expect(await mood(page)).toBe("none");
    for (const [phase, expected] of [["DISCUSSION", "talk"], ["VOTING", "act"], ["ELIMINATION", "reveal"], ["LOBBY", "none"]]) {
      room.push(view({ phase }));
      await expect.poll(() => mood(page), phase).toBe(expected);
    }
  });

  test("follows the mouse, unless less motion is asked for", async ({ page }) => {
    // The listener arrives with the page's script, so move until it is there.
    const move = async () => {
      await page.mouse.move(300, 200);
      await page.mouse.move(640, 320);
    };
    await page.goto("/");
    await expect(async () => {
      await move();
      await expect(pointerGlow(page)).toHaveAttribute("style", /translate3d\(640px, 320px/, { timeout: 500 });
    }).toPass();

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "networkidle" });
    await move();
    await expect(pointerGlow(page)).not.toHaveAttribute("style", /translate3d/);
  });

  test("goes out, and glass turns solid, when less transparency is asked for", async ({ page }) => {
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    });
    await page.goto("/play");
    await expect(page.getByRole("button", { name: "Host a Room" })).toBeVisible();
    await expect(page.locator(".ambient-light")).toBeHidden();
    await expect(page.locator("#play-main .glass-panel")).toHaveCSS("background-color", /^(rgb\(255, 255, 255\)|color\(srgb 1 1 1\))$/);
  });
});
