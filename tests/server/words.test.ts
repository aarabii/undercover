import { afterEach, describe, expect, it, vi } from "vitest";
import { runInDurableObject } from "cloudflare:test";
import { WORD_CATEGORIES } from "@game/types";
import { lobby, roomState, settle, stubFor } from "./support/game";

afterEach(() => vi.useRealTimers());

describe("The words of a game", () => {
  it("come from the chosen categories and level, game after game", async () => {
    const { code, host } = await lobby(4);
    host.send({ type: "host.settings.update", payload: { categories: ["Food", "Gaming"], difficulty: "hard" } });
    await host.until((view) => view.settings.categories.length === 2, "the categories");

    const seen: string[] = [];
    for (let game = 0; game < 30; game++) {
      host.send({ type: "host.start" });
      await host.until((view) => view.phase === "ROLE_REVEAL", "a new game");
      seen.push((await roomState(code)).game.pairId);
      host.send({ type: "host.endGame" });
      await host.until((view) => view.phase === "LOBBY", "the lobby");
      // Thirty games take an evening. Give back the messages they would have had time for.
      await runInDurableObject(stubFor(code), (room: any) => (room.allowances = new WeakMap()));
    }
    for (const id of seen) expect(id).toMatch(/^(food|gaming)-hard-/);
    // Ten food pairs and fifteen gaming pairs: none comes back before all have been played
    expect(new Set(seen.slice(0, 25)).size).toBe(25);
  });

  it("refuse a category that does not exist, and take all of them as any", async () => {
    const { host } = await lobby(1);
    host.send({ type: "host.settings.update", payload: { categories: ["Nonsense"] } });
    await settle();
    expect(host.view.settings.categories).toEqual([]);
    expect(host.errors).toHaveLength(1);

    host.send({ type: "host.settings.update", payload: { categories: ["Food"] } });
    await host.until((view) => view.settings.categories.length === 1, "one category");
    host.send({ type: "host.settings.update", payload: { categories: WORD_CATEGORIES.map((c) => c.id) } });
    await host.until((view) => view.settings.categories.length === 0, "any category");
  });

  it("are found for a room saved before categories could be combined", async () => {
    const { code, host } = await lobby(4);
    await runInDurableObject(stubFor(code), (_room, ctx) => {
      const room = JSON.parse(ctx.storage.sql.exec("SELECT state FROM room_state").one().state as string);
      delete room.settings.categories;
      room.settings.category = "random";
      ctx.storage.sql.exec("UPDATE room_state SET state = ?", JSON.stringify(room));
    });
    await runInDurableObject(stubFor(code), (room: any) => room.onStart());
    host.send({ type: "host.start" });
    await host.until((view) => view.phase === "ROLE_REVEAL", "a game");
    expect(host.view.settings.categories).toEqual([]);
    expect((await roomState(code)).game.civilianWord).toBeTruthy();
  });
});
