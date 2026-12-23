import { test, expect, type Page } from "./fixtures";

async function openCreateScreen(page: Page) {
  await page.goto("/play?action=create");
  await expect(page.getByTestId("room-code")).toBeVisible();
  return (await page.getByTestId("room-code").textContent())!.trim();
}

test.describe("Inviting friends", () => {
  test("copying says so, and copies the invite link", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async (text: string) => void ((window as any).copied = text) },
      });
    });
    const code = await openCreateScreen(page);
    await page.getByRole("button", { name: "Copy" }).click();
    await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
    expect(await page.evaluate(() => (window as any).copied)).toContain(`/r/${code}`);
  });

  test("closing the share sheet does not claim anything was copied", async ({ page }) => {
    await page.addInitScript(() => {
      (navigator as any).share = async () => {
        (window as any).shared = true;
        throw new DOMException("closed", "AbortError");
      };
    });
    await openCreateScreen(page);
    await page.getByRole("button", { name: "Invite friends" }).click();
    await expect.poll(() => page.evaluate(() => (window as any).shared)).toBe(true);
    await expect(page.getByRole("button", { name: "Copy", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Copied" })).toHaveCount(0);
  });

  test("a browser that cannot copy shows the link to copy by hand", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: undefined });
      document.execCommand = () => false;
    });
    const code = await openCreateScreen(page);
    await page.getByRole("button", { name: "Copy" }).click();
    await expect(page.getByText(`/r/${code}`)).toBeVisible();
  });

  for (const width of [320, 390]) {
    test(`the share dialog and its buttons fit a ${width} px screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 640 });
      const code = await openCreateScreen(page);
      await page.getByRole("button", { name: /^QR/ }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByText(code, { exact: true })).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Invite friends" })).toBeInViewport();
      // Polled, because the dialog slides in.
      await expect
        .poll(() =>
          page.evaluate(() => {
            const parts = [...document.querySelectorAll("button, [role=dialog] *")];
            return parts.filter((el) => {
              const box = el.getBoundingClientRect();
              return box.width > 0 && (box.left < 0 || box.right > innerWidth);
            }).length;
          })
        )
        .toBe(0);
    });
  }
});
