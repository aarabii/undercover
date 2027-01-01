import { test, expect, type Page } from "./fixtures";
import { openRoom, player, roster, types, view } from "./fakeRoom";

const PHONE = { width: 390, height: 844 };
const bar = (page: Page) => page.getByTestId("phase-bar");
const tiles = (page: Page) => page.locator('button[data-testid="player-tile"]');

async function fromMenu(page: Page, item: "Leave room" | "End game") {
  await page.getByRole("button", { name: "Room menu" }).click();
  await page.getByRole("dialog").getByRole("button", { name: item }).click();
}

/** How many vote tiles are on screen in full, and not under the header or a bar. */
function tilesInView(page: Page) {
  return tiles(page).evaluateAll((found) =>
    found.filter((tile) => {
      const box = tile.getBoundingClientRect();
      return [box.top + 2, box.bottom - 2].every((y) =>
        tile.contains(document.elementFromPoint(box.left + box.width / 2, y))
      );
    }).length
  );
}

test.describe("In a room", () => {
  test.use({ viewport: PHONE });

  test("the header holds the code, rules and menu, and there is no footer", async ({ page }) => {
    await openRoom(page, view());
    const header = page.locator("header[data-in-room]");
    await expect(header.getByRole("button", { name: /ABC234/ })).toBeVisible();
    await expect(header.getByRole("button", { name: /rules/i })).toBeVisible();
    await expect(header.getByRole("link")).toHaveCount(0);
    await expect(page.locator("footer")).toBeHidden();
    await expect(bar(page)).toHaveAttribute("data-phase", "DISCUSSION");
    await expect(page.locator("main h1")).toHaveCount(1);
    await header.getByRole("button", { name: /ABC234/ }).click();
    await expect(page.getByRole("dialog").getByText("ABC234", { exact: true })).toBeVisible();
  });

  test("leaving and ending the game ask first", async ({ page }) => {
    const room = await openRoom(page, view());
    await fromMenu(page, "End game");
    const ask = page.getByRole("alertdialog");
    await expect(ask).toContainText("All 4 players go back to the lobby");
    await ask.getByRole("button", { name: "Keep playing" }).click();
    await expect(ask).toHaveCount(0);
    expect(types(room)).not.toContain("host.endGame");
    await page.getByRole("dialog").getByRole("button", { name: "End game" }).click();
    await ask.getByRole("button", { name: "End game" }).click();
    await expect.poll(() => types(room)).toContain("host.endGame");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await fromMenu(page, "Leave room");
    await expect(ask).toContainText("for good");
    expect(types(room)).not.toContain("leave");
    await ask.getByRole("button", { name: "Leave room" }).click();
    await expect.poll(() => types(room)).toContain("leave");
  });

  test("a guest is not offered End game", async ({ page }) => {
    await openRoom(page, view({}, 4, 1));
    await page.getByRole("button", { name: "Room menu" }).click();
    await expect(page.getByRole("dialog").getByRole("button", { name: "Leave room" })).toBeVisible();
    await expect(page.getByRole("button", { name: "End game" })).toHaveCount(0);
  });

  for (const [who, me] of [["host", 0], ["guest", 1]] as const) {
    test(`all 11 suspects are on screen while voting (${who})`, async ({ page }) => {
      await openRoom(page, view({ phase: "VOTING" }, 12, me));
      await expect(tiles(page)).toHaveCount(11);
      await expect.poll(() => tilesInView(page)).toBe(11);
    });
  }

  test("casting a vote moves nothing, and says who was accused", async ({ page }) => {
    const room = await openRoom(page, view({ phase: "VOTING" }, 12));
    // Page coordinates, so that scrolling to a tile does not count as it moving.
    const places = () =>
      tiles(page).evaluateAll((t) =>
        t.map((x) => {
          const box = x.getBoundingClientRect();
          return [box.x, box.y + scrollY, box.width, box.height].map(Math.round).join(" ");
        })
      );
    await expect(tiles(page)).toHaveCount(11);
    const before = await places();
    await tiles(page).filter({ hasText: "Cara" }).click();
    await expect.poll(() => types(room)).toContain("vote.cast");
    const me = { ...view().me, myVote: "p2" };
    room.push(view({ phase: "VOTING", votedCount: 5, me }, 12));
    await expect(page.getByText("You accused: Cara")).toBeVisible();
    await expect(bar(page)).toContainText("5 of 12 voted");
    expect(await places()).toEqual(before);
  });

  test("End voting asks only while votes are missing", async ({ page }) => {
    const room = await openRoom(page, view({ phase: "VOTING", votedCount: 1 }));
    await page.getByRole("button", { name: "End voting" }).click();
    await expect(page.getByRole("alertdialog")).toContainText("3 players have not voted");
    expect(types(room)).not.toContain("host.endVoting");
    await page.getByRole("button", { name: "Keep voting" }).click();
    room.push(view({ phase: "VOTING", votedCount: 4 }));
    await page.getByRole("button", { name: "End voting" }).click();
    await expect.poll(() => types(room)).toContain("host.endVoting");
  });

  test("the host can let a latecomer in without leaving the game", async ({ page }) => {
    const room = await openRoom(page, view());
    const late = player(9, { name: "Latecomer", status: "pending", isHost: false });
    room.push(view({ pendingRequests: [late] }));
    await expect(page.getByRole("status").filter({ hasText: "Latecomer is waiting at the door" })).toHaveCount(1);
    await page.getByRole("button", { name: /1 waiting at the door/ }).click();
    await expect(page.getByRole("dialog")).toContainText("until the next game");
    await page.setViewportSize({ width: 320, height: 568 });
    // Polled, because the dialog zooms in.
    await expect
      .poll(() =>
        page.getByRole("dialog").evaluate((dialog) => {
          const frame = dialog.getBoundingClientRect();
          return [...dialog.querySelectorAll("button")].filter((button) => {
            const box = button.getBoundingClientRect();
            return box.left < frame.left + 12 || box.right > frame.right - 12;
          }).length;
        })
      )
      .toBe(0);
    await page.getByTestId("pending-request-Latecomer").getByRole("button", { name: /approve/i }).click();
    await expect.poll(() => types(room)).toContain("host.approve");
    room.push(view());
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(bar(page)).toHaveAttribute("data-phase", "DISCUSSION");
  });

  test("a phase change closes the secret card and is announced once", async ({ page }) => {
    const room = await openRoom(page, view());
    await page.getByRole("button", { name: "Show Secret Info" }).click();
    await expect(page.getByTestId("role-card-title")).toBeVisible();
    room.push(view({ phase: "VOTING" }));
    await expect(page.getByTestId("role-card-title")).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "Voting. Round 1." })).toHaveCount(1);
  });

  test("the last ten seconds are announced", async ({ page }) => {
    await openRoom(page, view({ endsAt: Date.now() + 11_000 }));
    await expect(page.getByRole("status").filter({ hasText: "10 seconds left" })).toHaveCount(1);
  });

  test("a spectator sees the phase and the time", async ({ page }) => {
    const players = [...roster(4), player(4, { status: "waiting" })];
    await openRoom(page, view({ players }, 5, 4));
    await expect(bar(page)).toHaveAttribute("data-phase", "DISCUSSION");
    await expect(bar(page).getByRole("timer")).toHaveText(/1:\d\d/);
  });

  test("the verdict is said once, and shows everyone who went out", async ({ page }) => {
    const players = roster(5);
    players[2] = player(2, { status: "eliminated", eliminated: { reason: "VOTED", round: 1, role: "UNDERCOVER" } });
    players[3] = player(3, { status: "eliminated", eliminated: { reason: "DISCONNECTED", round: 1, role: "CIVILIAN" } });
    const lastElimination = {
      isTie: false, eliminatedId: "p2", role: "UNDERCOVER", reason: "VOTED",
      eliminations: [
        { id: "p3", role: "CIVILIAN", reason: "DISCONNECTED" },
        { id: "p2", role: "UNDERCOVER", reason: "VOTED" },
      ],
    };
    await openRoom(page, view({ phase: "ELIMINATION", players, lastElimination }));
    await expect(page.getByText("The Verdict", { exact: true })).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "Cara is out" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Deshawn is out" })).toBeVisible();
    await expect(page.getByText("Never came back")).toBeVisible();
  });

  test("Mr. White can send the guess again if it is refused or lost", async ({ page }) => {
    const lastElimination = {
      isTie: false, eliminatedId: "p0", role: "MR_WHITE", reason: "VOTED",
      eliminations: [{ id: "p0", role: "MR_WHITE", reason: "VOTED" }],
    };
    const guessing = () => view({ phase: "MRWHITE_GUESS", lastElimination, me: { id: "p0", status: "eliminated" } });
    const room = await openRoom(page, guessing());
    await page.getByPlaceholder("Enter your word guess").fill("harbor");
    await page.getByRole("button", { name: "Submit Guess" }).click();
    await expect(page.getByRole("button", { name: "Guess Sent" })).toBeDisabled();
    room.error("INVALID_PHASE");
    await expect(page.getByRole("button", { name: "Submit Guess" })).toBeEnabled();
    // And one the server never answers.
    await page.getByRole("button", { name: "Submit Guess" }).click();
    await expect(page.getByRole("button", { name: "Submit Guess" })).toBeEnabled({ timeout: 10_000 });
    await expect(page.getByRole("paragraph").filter({ hasText: "No answer" })).toBeVisible();
    expect(types(room).filter((t) => t === "mrwhite.guess")).toHaveLength(2);
  });

  test("game over makes no claim about how long it took", async ({ page }) => {
    const gameOver = {
      winner: "CIVILIANS", reason: "ALL_INFILTRATORS_ELIMINATED", civilianWord: "Harbour", undercoverWord: "Port",
      playerRoles: { p0: { role: "CIVILIAN", word: "Harbour" }, p1: { role: "UNDERCOVER", word: "Port" } },
    };
    await openRoom(page, view({ phase: "GAME_OVER", gameOver }));
    await expect(page.getByRole("heading", { level: 1, name: "Civilians Win" })).toBeVisible();
    await expect(page.locator("main")).not.toContainText("minutes");
  });
});

test.describe("Found by playing", () => {
  test.use({ viewport: PHONE });

  const whiteOut = {
    isTie: false, eliminatedId: "p1", role: "MR_WHITE", reason: "VOTED",
    eliminations: [{ id: "p1", role: "MR_WHITE", reason: "VOTED" }],
  };
  const gameOver = (civilianWord: string) => ({
    winner: "CIVILIANS", reason: "ALL_INFILTRATORS_ELIMINATED", civilianWord, undercoverWord: "Port",
    playerRoles: { p0: { role: "UNDERCOVER", word: "Port" }, p1: { role: "CIVILIAN", word: civilianWord } },
  });
  const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

  test("a voted-out player's screen starts at the top", async ({ page }) => {
    const players = roster(4);
    players[0] = player(0, { status: "eliminated" });
    await openRoom(page, view({ players, me: { id: "p0", status: "eliminated" } }));
    // The bar around the header, so its padding and border do not count as a gap.
    const headerBar = page.locator("div:has(> #play-header)");
    const gap = async () => {
      const header = (await headerBar.boundingBox())!;
      return Math.abs((await bar(page).boundingBox())!.y - (header.y + header.height));
    };
    await expect.poll(gap).toBeLessThan(1);
  });

  test("Mr. White is told he was caught, and everyone hears that he missed", async ({ page }) => {
    const players = roster(5);
    players[1] = player(1, { status: "eliminated", eliminated: { reason: "VOTED", round: 1, role: "MR_WHITE" } });
    const me = { id: "p1", status: "eliminated" };
    const room = await openRoom(page, view({ phase: "ELIMINATION", players, lastElimination: whiteOut, me }, 5, 1));
    await expect(page.getByText("Caught. You get one guess")).toBeVisible();
    await expect(page.getByText("Mr. White gets one last guess.")).toBeVisible();
    room.push(view({ phase: "DISCUSSION", round: 2, players, lastElimination: whiteOut, me }, 5, 1));
    await expect(page.getByRole("paragraph").filter({ hasText: "Mr. White missed" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Round 2. Mr. White missed" })).toHaveCount(1);
  });

  test("the discussion says what to do, and a hidden role card warns you", async ({ page }) => {
    await openRoom(page, view());
    await expect(page.getByText("Take turns giving one clue")).toBeVisible();
    await page.getByRole("button", { name: "Show Secret Info" }).click();
    await expect(page.getByRole("dialog")).toContainText("it could be you");
  });

  test("game over says whether you won, and keeps long words whole", async ({ page }) => {
    await openRoom(page, view({ phase: "GAME_OVER", gameOver: gameOver("Doomscrolling") }));
    await expect(page.getByRole("paragraph").filter({ hasText: "You were the Undercover. You lost." })).toBeVisible();
    for (const size of [PHONE, { width: 320, height: 568 }]) {
      await page.setViewportSize(size);
      const words = page.getByText(/^"?Doomscrolling"?$/);
      await expect(words).toHaveCount(2);
      for (const word of await words.all()) {
        expect(await word.evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
        })).toBe(1);
      }
    }
  });

  test("a double tap on Skip Timer cannot land on Pause", async ({ page }) => {
    const room = await openRoom(page, view({ phase: "ROLE_REVEAL" }));
    await expect(page.getByRole("button", { name: "Skip Timer" })).toBeEnabled();
    room.push(view({ phase: "DISCUSSION" }));
    const pause = page.getByRole("button", { name: "Pause" });
    await pause.click({ force: true });
    await expect(pause).toBeEnabled();
    expect(room.sent.filter((message) => message.type === "host.pause")).toEqual([]);
    await pause.click();
    await expect.poll(() => room.sent.filter((message) => message.type === "host.pause").length).toBe(1);
  });

  test("focus moves to the phase heading only when its control is gone", async ({ page }) => {
    const room = await openRoom(page, view({ phase: "ROLE_REVEAL" }));
    const skip = page.getByRole("button", { name: "Skip Timer" });
    await skip.focus();
    room.push(view({ phase: "DISCUSSION" }));
    await expect(bar(page)).toHaveAttribute("data-phase", "DISCUSSION");
    await expect(skip).toBeFocused();
    room.push(view({ phase: "VOTING" }));
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  });

  test("a phone held sideways can see faces to vote for", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await openRoom(page, view({ phase: "VOTING" }, 12));
    await expect.poll(() => tilesInView(page)).toBeGreaterThanOrEqual(4);
    await page.evaluate(() => scrollTo(0, 200));
    await expect(bar(page)).not.toBeInViewport({ ratio: 0.5 });
  });

  for (const phase of ["VOTING", "DISCUSSION"]) {
    test(`text at twice the size stays on screen, without overlaps (${phase})`, async ({ page }) => {
      await openRoom(page, view({ phase }, 12, 1));
      await page.addStyleTag({ content: "html { font-size: 32px }" });
      await expect.poll(() => sideways(page)).toBeLessThanOrEqual(0);
      const overlaps = await page.getByTestId("player-tile").evaluateAll((found) => {
        const boxes = found.map((t) => t.getBoundingClientRect());
        return boxes.filter((a, i) =>
          boxes.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
        ).length;
      });
      expect(overlaps).toBe(0);
      // The bars would take half the screen, so they scroll away and leave it to the players
      await page.getByTestId("player-tile").last().scrollIntoViewIfNeeded();
      await expect(bar(page)).not.toBeInViewport({ ratio: 0.5 });
      const cut = await bar(page)
        .getByRole("button")
        .evaluateAll((found) => found.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent));
      expect(cut).toEqual([]);
    });
  }
});

test.describe("When something you were using goes away", () => {
  test.use({ viewport: PHONE });
  const card = { variant: "WORD_ONLY", word: "Harbour" };
  const knocking = (...ids: number[]) => ids.map((i) => player(i, { status: "pending" }));

  test("a vote for someone who leaves asks you to vote again", async ({ page }) => {
    const me = (myVote?: string) => ({ id: "p0", status: "active", card, myVote });
    const room = await openRoom(page, view({ phase: "VOTING", me: me("p2") }));
    await expect(page.getByText("You accused: Cara")).toBeVisible();

    const eliminated = { reason: "LEFT", round: 1, role: "CIVILIAN" };
    const players = roster(4).map((p) => (p.id === "p2" ? { ...p, status: "eliminated", presence: "away", eliminated } : p));
    room.push(view({ phase: "VOTING", players, me: me() }));
    await expect(page.getByRole("status").filter({ hasText: "Vote again: Cara is gone." })).toHaveCount(1);
    await expect(page.locator("p:not(.sr-only)", { hasText: "Vote again: Cara is gone." })).toBeVisible();

    room.push(view({ phase: "VOTING", players, me: me("p3") }));
    await expect(page.getByText("You accused: Deshawn")).toBeVisible();
  });

  test("a vote the server lost in a restart is cast again, unless the accused has left", async ({ page }) => {
    const me = (myVote?: string) => ({ id: "p0", status: "active", card, myVote });
    const votes = () => room.sent.filter((m) => m.type === "vote.cast").map((m) => m.payload.targetId);
    const room = await openRoom(page, view({ phase: "VOTING", me: me("p2") }));
    await expect(page.getByText("You accused: Cara")).toBeVisible();
    room.drop(view({ phase: "VOTING", me: me() }));
    await expect.poll(votes).toEqual(["p2"]);

    // Changed to Deshawn, but the server comes back with the first vote
    room.push(view({ phase: "VOTING", me: me("p3") }));
    await expect(page.getByText("You accused: Deshawn")).toBeVisible();
    room.drop(view({ phase: "VOTING", me: me("p2") }));
    await expect.poll(votes).toEqual(["p2", "p3"]);

    room.push(view({ phase: "VOTING", me: me("p3") }));
    await expect(page.getByText("You accused: Deshawn")).toBeVisible();
    const eliminated = { reason: "LEFT", round: 1, role: "CIVILIAN" };
    const players = roster(4).map((p) => (p.id === "p3" ? { ...p, status: "eliminated", presence: "away", eliminated } : p));
    room.drop(view({ phase: "VOTING", players, me: me() }));
    await expect(page.locator("p:not(.sr-only)", { hasText: "Vote again: Deshawn is gone." })).toBeVisible();
    expect(votes()).toEqual(["p2", "p3"]);
  });

  test("answering join requests with the keyboard keeps your place in the lobby", async ({ page }) => {
    const lobby = (...ids: number[]) =>
      view({ phase: "LOBBY", round: 0, players: roster(2), pendingRequests: knocking(...ids) });
    const room = await openRoom(page, lobby(5, 6));
    const approve = page.getByRole("button", { name: "Approve", exact: true });
    await approve.first().focus();
    await page.keyboard.press("Enter");
    room.push(lobby(6));
    await expect(page.getByRole("heading", { name: /At the door/ })).toBeFocused();
    await approve.focus();
    await page.keyboard.press("Enter");
    room.push(lobby());
    await expect(page.getByRole("heading", { name: /^Players/ })).toBeFocused();
  });

  test("answering the last one during a game returns to the phase heading", async ({ page }) => {
    const room = await openRoom(page, view({ pendingRequests: knocking(5) }));
    await page.locator("[data-slot=bottom-bar]").getByRole("button").first().focus();
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Approve", exact: true }).focus();
    await page.keyboard.press("Enter");
    room.push(view({ pendingRequests: [] }));
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  });

  test("Mr. White's empty card keeps its brackets together on a narrow phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await openRoom(page, view({ me: { id: "p0", status: "active", card: { variant: "MR_WHITE", word: null } } }));
    await page.getByRole("button", { name: "Show Secret Info" }).click();
    const lines = await page.getByText("ABSOLUTELY").evaluate((el) => {
      const text = el.firstChild as Text;
      const top = (at: number) => {
        const range = document.createRange();
        range.setStart(text, at);
        range.setEnd(text, at + 1);
        return Math.round(range.getBoundingClientRect().top);
      };
      const all = text.data;
      return [top(all.indexOf("[")) === top(all.indexOf("A")), top(all.indexOf("]")) === top(all.lastIndexOf("G"))];
    });
    expect(lines).toEqual([true, true]);
  });
});

test.describe("Header outside a room", () => {
  for (const path of ["/", "/play"]) {
    test(`nothing in it overlaps at 320 px on ${path}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto(path);
      const overlap = await page.locator("header").first().evaluate((header) => {
        const boxes = [...header.querySelectorAll("img, span, button")]
          .filter((el) => !el.closest(".sr-only") && el.children.length === 0)
          .map((el) => el.getBoundingClientRect())
          .filter((box) => box.width > 1);
        const brand = header.firstElementChild!.getBoundingClientRect();
        const nav = header.querySelector("nav")!.getBoundingClientRect();
        const outside = boxes.filter((box) => box.right > innerWidth || box.left < 0).length;
        const wide = [...header.firstElementChild!.querySelectorAll("span")].some(
          (el) => !el.closest(".sr-only") && el.getBoundingClientRect().right > nav.left
        );
        return outside > 0 || wide || brand.right > nav.left + 1;
      });
      expect(overlap).toBe(false);
    });
  }
});
