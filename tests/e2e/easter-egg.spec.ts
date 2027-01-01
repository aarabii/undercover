import { test, expect, type Page } from "./fixtures";
import { openRoom, player, roster, view } from "./fakeRoom";

const SECRET = /^data:image\/jpeg/;
const PICKED = /^data:image\/svg.{1000}/;

const face = (page: Page, name: string) => page.getByTitle(name, { exact: true }).locator("img");

test.describe("The codenames with a face of their own", () => {
  test("show the photo however they are written, and nobody else does", async ({ page }) => {
    // "Aarab 2" is what the server makes of a name that is taken; a Turkish keyboard writes İ
    const secret = ["Caya", "AARAB", "aArAbIi", "Aarab 2", "Caya 2 2", "AARABİİ"];
    const others = ["Aarabella", "Cayan", "Mr Aarab", "Caya2", "constructor"];
    const players = [...secret, ...others].map((name, i) => player(i, { name }));
    await openRoom(page, view({ phase: "LOBBY", round: 0, players }));
    for (const name of secret) {
      await expect(face(page, name), name).toHaveAttribute("src", SECRET);
      expect(await face(page, name).evaluate((img: HTMLImageElement) => img.naturalWidth), name).toBe(150);
    }
    for (const name of others) await expect(face(page, name), name).toHaveAttribute("src", PICKED);
  });

  test("follow the name as it is typed, and leave the picked avatar alone", async ({ page }) => {
    await page.goto("/play?action=join");
    const tile = page.getByTestId("player-tile");
    const name = page.locator("#player-name-input");
    await name.fill("Ann");
    await expect(tile.locator("img")).toHaveAttribute("src", PICKED);
    const picked = await tile.locator("img").getAttribute("src");

    await name.fill(" caya ");
    await expect(tile.locator("img")).toHaveAttribute("src", SECRET);
    await expect(tile).toHaveAccessibleName("change avatar");
    await name.fill("cayan");
    await expect(tile.locator("img")).toHaveAttribute("src", picked!);
  });

  test("send the picked avatar to the server, not the photo", async ({ page }) => {
    const room = await openRoom(page, view({ phase: "LOBBY", round: 0, players: [player(0, { name: "Aarab" })] }));
    const { avatar } = room.sent.find((message) => message.type === "hello")!.payload.profile;
    expect(Object.keys(avatar).sort()).toEqual(expect.arrayContaining(["seed", "style"]));
    expect(JSON.stringify(room.sent)).not.toContain("image/jpeg");
  });

  test("have it at the door and in the verdict too, where the name is beside the face", async ({ page }) => {
    const knocking = player(5, { name: "aarabii", status: "pending" });
    const room = await openRoom(page, view({ phase: "LOBBY", round: 0, players: roster(3), pendingRequests: [knocking] }));
    await expect(page.getByTestId("pending-request-aarabii").locator("img")).toHaveAttribute("src", SECRET);

    const players = roster(5);
    players[2] = player(2, { name: "Caya", status: "eliminated", eliminated: { reason: "VOTED", round: 1, role: "CIVILIAN" } });
    const eliminations = [{ id: "p2", role: "CIVILIAN", reason: "VOTED" }];
    room.push(view({ phase: "ELIMINATION", players, lastElimination: { isTie: false, eliminatedId: "p2", eliminations } }));
    await expect(page.getByRole("heading", { name: "Caya is out" })).toBeVisible();
    await expect(page.locator('main img[src^="data:image/jpeg"]')).toHaveCount(2);
  });

  test("fall back to the picked avatar if the photo cannot be drawn", async ({ page }) => {
    await page.route(/\/aarab[^/]*\.jpg/, (route) =>
      route.fulfill({ contentType: "text/javascript", body: 'export default "data:image/jpeg;base64,bm90IGEgcGljdHVyZQ=="' })
    );
    await openRoom(page, view({ phase: "LOBBY", round: 0, players: [player(0, { name: "Aarab" }), player(1, { name: "Caya" }), player(2)] }));
    for (const name of ["Aarab", "Caya"]) {
      await expect(face(page, name)).toHaveAttribute("src", PICKED);
      await expect.poll(() => face(page, name).evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    }
  });
});
