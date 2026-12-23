import { describe, test, expect } from "bun:test";
import { ActionOutbox, stampOf } from "../../apps/web/src/lib/outbox";

const view = (phase: string, round = 1, word = "apple") =>
  ({ phase, round, me: { card: { variant: "WORD_ONLY", word } } }) as any;
const vote = (targetId: string) => ({ type: "vote.cast", payload: { targetId } }) as const;

describe("actions held while reconnecting", () => {
  test("keeps only the newest vote, in order with other actions", () => {
    const box = new ActionOutbox();
    const stamp = stampOf(view("VOTING"));
    box.add(vote("a"), stamp);
    box.add({ type: "host.pause" }, stamp);
    box.add(vote("b"), stamp);
    expect(box.drain(stamp)).toEqual([{ type: "host.pause" }, vote("b")]);
    expect(box.drain(stamp)).toEqual([]);
  });

  test("drops actions from a finished phase, round or game", () => {
    for (const later of [view("ELIMINATION"), view("VOTING", 2), view("VOTING", 1, "pear")]) {
      const box = new ActionOutbox();
      box.add(vote("a"), stampOf(view("VOTING")));
      expect(box.drain(stampOf(later))).toEqual([]);
    }
  });
});

describe("repeated taps while reconnecting", () => {
  test("send an identical action once, in the order last asked", () => {
    const box = new ActionOutbox();
    const stamp = stampOf(view("ROLE_REVEAL"));
    box.add({ type: "host.skip" }, stamp);
    box.add({ type: "host.skip" }, stamp);
    box.add({ type: "host.pause" }, stamp);
    box.add({ type: "host.resume" }, stamp);
    box.add({ type: "host.pause" }, stamp);
    expect(box.drain(stamp).map((m) => m.type)).toEqual([
      "host.skip",
      "host.resume",
      "host.pause",
    ]);
  });
});
