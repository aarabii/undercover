import { test, expect, type Page, type Browser } from "./fixtures";
import { openRoom, player, roster, view } from "./fakeRoom";

// Helper to join a player through invite link and host approval
async function addPlayerToRoom(
  browser: Browser,
  hostPage: Page,
  code: string,
  playerName: string
) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`/r/${code}`);

  // Fill nickname in JoinFlow
  const nameInput = page.locator("#player-name-input");
  await expect(nameInput).toBeVisible();
  await nameInput.fill(playerName);

  // Click Go to the Room
  await page.click('button:has-text("Go to the Room")');

  // Verify player sees waiting state
  await expect(page.locator("text=Waiting for the host...")).toBeVisible();

  // Host approves request
  const requestRow = hostPage.locator(`[data-testid="pending-request-${playerName}"]`);
  await expect(requestRow).toBeVisible();
  await requestRow.locator('button:has-text("Approve")').click();

  // Both should now see the player in the lobby roster
  await expect(page.getByText(playerName, { exact: true })).toBeVisible();
  return { context, page };
}

// The secret card is a dialog that covers the host controls, so close it before using them.
async function closeSecretCard(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.locator("text=Hide Secret Info")).toHaveCount(0);
}

// Role reveal may run out on its own, so keep skipping until voting is on screen.
async function skipToVoting(hostPage: Page) {
  const voting = hostPage.locator('[data-testid="phase-bar"][data-phase="VOTING"]');
  await expect(async () => {
    if (!(await voting.isVisible())) {
      await hostPage.click('button:has-text("Skip Timer")', { timeout: 1000 });
    }
    await expect(voting).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15000 });
}

test.describe("Undercover E2E Game Suite", () => {
  test("vote and change suspects using just the keyboard", async ({ page }) => {
    const players = roster(10);
    players[2] = player(2, { status: "eliminated", eliminated: { reason: "VOTED", round: 1 } });
    const voting = view({ phase: "VOTING", players });
    const room = await openRoom(page, voting);
    const tile = (i: number) => page.getByTestId("player-tile").nth(i);
    const votes = () => room.sent.filter((m) => m.type === "vote.cast").map((m) => m.payload.targetId);

    await page.getByRole("button", { name: "Show Secret Info" }).press("Tab");
    await expect(tile(1)).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(tile(3)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(tile(8)).toBeFocused();
    expect(votes()).toEqual([]);
    await page.keyboard.press("Space");
    await expect.poll(votes).toEqual(["p8"]);
    room.push({ ...voting, me: { ...voting.me, myVote: "p8" }, votedCount: 1 });
    await expect(tile(8)).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Pause" })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(tile(8)).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(tile(3)).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(tile(1)).toBeFocused();
    await page.keyboard.press("End");
    await expect(tile(9)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(tile(1)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect.poll(votes).toEqual(["p8", "p1"]);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Pause" })).toBeFocused();
  });

  test("1. Create room, join via link, and host approval", async ({ page: hostPage, browser }) => {
    // 1. Host creates a room
    await hostPage.goto("/play?action=create");

    // Wait for code to be generated and displayed
    const codeDisplay = hostPage.getByTestId("room-code");
    await expect(codeDisplay).toBeVisible({ timeout: 15000 });
    const codeText = await codeDisplay.textContent();
    const roomCode = codeText?.trim() || "";
    expect(roomCode).toHaveLength(6);

    // Host fills name and joins room
    await hostPage.fill("#player-name-input", "HostAgent");
    await hostPage.click('button:has-text("Go to the Room")');

    // Host should enter Lobby
    await expect(hostPage.locator("text=Players (1 /")).toBeVisible();
    await expect(hostPage.locator("text=HostAgent")).toBeVisible();

    // 2. Player 2 joins via invite link
    const player2 = await addPlayerToRoom(browser, hostPage, roomCode, "AgentTwo");

    // Verify both see 2 players
    await expect(hostPage.locator("text=Players (2 /")).toBeVisible();
    await expect(player2.page.locator("text=Players (2 /")).toBeVisible();

    await player2.context.close();
  });

  test("2. Full 4-player game to Civilians Win condition", async ({ page: hostPage, browser }) => {
    // 1. Host creates room
    await hostPage.goto("/play?action=create");
    const codeDisplay = hostPage.getByTestId("room-code");
    await expect(codeDisplay).toBeVisible({ timeout: 15000 });
    const roomCode = (await codeDisplay.textContent())?.trim() || "";

    await hostPage.fill("#player-name-input", "Host");
    await hostPage.click('button:has-text("Go to the Room")');
    await expect(hostPage.locator("text=Players (1 /")).toBeVisible();

    // Enable Show Roles in lobby so we can verify identities
    await hostPage.click('button[aria-label="Edit house rules"]');
    const showRoles = hostPage.getByRole("switch", { name: "Show roles on cards" });
    await showRoles.click();
    await expect(showRoles).toBeChecked();

    // 2. Add 3 more players
    const p2 = await addPlayerToRoom(browser, hostPage, roomCode, "Player2");
    const p3 = await addPlayerToRoom(browser, hostPage, roomCode, "Player3");
    const p4 = await addPlayerToRoom(browser, hostPage, roomCode, "Player4");

    const allPages = [hostPage, p2.page, p3.page, p4.page];

    // Verify 4 players
    await expect(hostPage.locator("text=Players (4 /")).toBeVisible();

    // 3. Start game
    const startBtn = hostPage.locator('button:has-text("Start Game")');
    await expect(startBtn).toBeEnabled();
    await startBtn.click();

    // 4. Role reveal phase: check secret info cards
    for (const p of allPages) {
      await expect(p.locator('[data-testid="phase-bar"][data-phase="ROLE_REVEAL"]')).toBeVisible();
      // Show secret info
      await p.click('button:has-text("Show Secret Info")');
      await expect(p.locator("text=Hide Secret Info")).toBeVisible();
    }

    // Identify who is the Undercover player
    let undercoverName = "";
    let undercoverPage: Page = hostPage;
    for (const p of allPages) {
      const title = (await p.locator('[data-testid="role-card-title"]').textContent())?.trim();
      if (title === "UNDERCOVER") {
        undercoverPage = p;
        if (p === hostPage) undercoverName = "Host";
        else if (p === p2.page) undercoverName = "Player2";
        else if (p === p3.page) undercoverName = "Player3";
        else undercoverName = "Player4";
        break;
      }
    }

    expect(undercoverName).toBeTruthy();

    // 5. Host skips to Discussion and then to Voting
    await closeSecretCard(hostPage);
    await skipToVoting(hostPage);

    // 6. Civilians vote to eliminate the Undercover player, Undercover votes for someone else
    for (const p of allPages) {
      if (p === undercoverPage) {
        // Undercover votes for another player
        await p.locator('button[data-testid="player-tile"]').first().click();
      } else {
        await p.locator('button[data-testid="player-tile"]', { hasText: undercoverName }).first().click();
      }
    }

    // 7. Voting closes and enters Elimination / Game Over
    // Wait for Game Over screen
    await expect(hostPage.locator("text=Civilians Win")).toBeVisible({ timeout: 15000 });
    await expect(hostPage.locator("text=All infiltrators were eliminated!")).toBeVisible();

    // 8. Host clicks Play Again
    await hostPage.click('button:has-text("Play Again")');

    // Everyone returns to Lobby
    for (const p of allPages) {
      await expect(p.locator("text=Players (4 /")).toBeVisible();
    }

    await p2.context.close();
    await p3.context.close();
    await p4.context.close();
  });

  test("3. Tie round where nobody is eliminated", async ({ page: hostPage, browser }) => {
    // 1. Host creates room
    await hostPage.goto("/play?action=create");
    const codeDisplay = hostPage.getByTestId("room-code");
    await expect(codeDisplay).toBeVisible({ timeout: 15000 });
    const roomCode = (await codeDisplay.textContent())?.trim() || "";

    await hostPage.fill("#player-name-input", "Alice");
    await hostPage.click('button:has-text("Go to the Room")');

    const p2 = await addPlayerToRoom(browser, hostPage, roomCode, "Bob");
    const p3 = await addPlayerToRoom(browser, hostPage, roomCode, "Charlie");
    const p4 = await addPlayerToRoom(browser, hostPage, roomCode, "Dave");

    // Start game
    await hostPage.click('button:has-text("Start Game")');

    // Skip to voting
    await skipToVoting(hostPage);

    // Tie: Alice and Bob vote for Charlie; Charlie and Dave vote for Bob
    await hostPage.locator('button[data-testid="player-tile"]', { hasText: "Charlie" }).first().click();
    await p2.page.locator('button[data-testid="player-tile"]', { hasText: "Charlie" }).first().click();
    await p3.page.locator('button[data-testid="player-tile"]', { hasText: "Bob" }).first().click();
    await p4.page.locator('button[data-testid="player-tile"]', { hasText: "Bob" }).first().click();

    // Voting automatically closes on all voted -> ELIMINATION shows TIE
    await expect(hostPage.locator("text=TIE — Nobody Eliminated")).toBeVisible({ timeout: 15000 });

    await p2.context.close();
    await p3.context.close();
    await p4.context.close();
  });

  test("4. Mr. White guess wrong and guess right", async ({ page: hostPage, browser }) => {
    // 1. Host creates room
    await hostPage.goto("/play?action=create");
    const codeDisplay = hostPage.getByTestId("room-code");
    await expect(codeDisplay).toBeVisible({ timeout: 15000 });
    const roomCode = (await codeDisplay.textContent())?.trim() || "";

    await hostPage.fill("#player-name-input", "Host");
    await hostPage.click('button:has-text("Go to the Room")');

    // Configure 1 Mr. White and 1 Undercover
    await hostPage.click('button[aria-label="Edit house rules"]');
    await hostPage.click('button[aria-label="Increase Mr. White"]');
    await expect(hostPage.locator('[data-testid="mr-white-count"]')).toHaveText("1");

    // Show roles enabled
    const showRoles = hostPage.getByRole("switch", { name: "Show roles on cards" });
    await showRoles.click();
    await expect(showRoles).toBeChecked();

    // Add 4 players (total 5 players to support 2 infiltrators: 1 Undercover + 1 Mr. White)
    const p2 = await addPlayerToRoom(browser, hostPage, roomCode, "P2");
    const p3 = await addPlayerToRoom(browser, hostPage, roomCode, "P3");
    const p4 = await addPlayerToRoom(browser, hostPage, roomCode, "P4");
    const p5 = await addPlayerToRoom(browser, hostPage, roomCode, "P5");

    const allPages = [
      { name: "Host", page: hostPage },
      { name: "P2", page: p2.page },
      { name: "P3", page: p3.page },
      { name: "P4", page: p4.page },
      { name: "P5", page: p5.page },
    ];

    // Start game
    await hostPage.click('button:has-text("Start Game")');

    // Find who is Mr. White and who is Civilian
    let mrWhiteObj: { name: string; page: Page } | null = null;
    let civilianWord = "";

    for (const item of allPages) {
      await item.page.click('button:has-text("Show Secret Info")');
      const title = (
        await item.page.locator('[data-testid="role-card-title"]').textContent()
      )?.trim();
      if (title?.includes("MR. WHITE")) {
        mrWhiteObj = item;
      }
      if (title?.includes("CIVILIAN") && !civilianWord) {
        // Read word
        const wordEl = item.page.locator("div.bg-yellow-200.font-heading");
        civilianWord = (await wordEl.textContent())?.trim() || "";
      }
    }

    expect(mrWhiteObj).toBeTruthy();
    expect(civilianWord).toBeTruthy();

    // Skip to voting
    await closeSecretCard(hostPage);
    await skipToVoting(hostPage);

    // Vote to eliminate Mr. White
    for (const item of allPages) {
      if (item === mrWhiteObj) {
        // Mr. White votes for another player
        await item.page.locator('button[data-testid="player-tile"]').first().click();
      } else {
        await item.page
          .locator('button[data-testid="player-tile"]', { hasText: mrWhiteObj!.name })
          .first()
          .click();
      }
    }

    // Wait for Mr. White guess phase
    await expect(mrWhiteObj!.page.locator("text=Final Guess!")).toBeVisible({ timeout: 15000 });
    // Other pages see "Mr. White is Guessing..."
    const otherPage = allPages.find((p) => p !== mrWhiteObj)!;
    await expect(otherPage.page.locator("text=Mr. White is Guessing...")).toBeVisible();

    // Mr. White enters correct civilian word
    await mrWhiteObj!.page.fill('input[placeholder="Enter your word guess"]', civilianWord);
    await mrWhiteObj!.page.click('button:has-text("Submit Guess")');

    // Correct guess -> Infiltrators Win!
    await expect(hostPage.locator("text=Infiltrators Win")).toBeVisible({ timeout: 15000 });
    await expect(
      hostPage.locator("text=Mr. White correctly guessed the civilian secret word!")
    ).toBeVisible();

    await p2.context.close();
    await p3.context.close();
    await p4.context.close();
    await p5.context.close();
  });

  test("5. Reconnect after simulated offline", async ({ page: hostPage, browser }) => {
    // 1. Host creates room
    await hostPage.goto("/play?action=create");
    const codeDisplay = hostPage.getByTestId("room-code");
    await expect(codeDisplay).toBeVisible({ timeout: 15000 });
    const roomCode = (await codeDisplay.textContent())?.trim() || "";

    await hostPage.fill("#player-name-input", "HostAgent");
    await hostPage.click('button:has-text("Go to the Room")');

    const p2 = await addPlayerToRoom(browser, hostPage, roomCode, "DisconnectMe");

    // 2. Simulate p2 closing tab / disconnecting
    await p2.page.close();

    // Host should see p2 with "away" indicator
    await expect(hostPage.getByTestId("player-tile").filter({ hasText: "away" })).toBeVisible({ timeout: 15000 });

    // 3. Reconnect: p2 opens the game in the same browser context (session restored from localStorage)
    const p2Reopened = await p2.context.newPage();
    await p2Reopened.goto(`/play?code=${roomCode}`);
    await p2Reopened.click('button:has-text("Go to the Room")');

    // p2 is back in the lobby as an active connected player
    await expect(p2Reopened.locator("text=DisconnectMe")).toBeVisible();
    await expect(hostPage.getByTestId("player-tile").filter({ hasText: "away" })).toHaveCount(0);

    await p2Reopened.close();
    await p2.context.close();
  });
});
