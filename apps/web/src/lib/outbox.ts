import type { ClientMessage } from "@game/protocol";
import type { RoomView } from "@game/types";

/** Identifies the phase an action was meant for. The card tells one game's round 1 from the next. */
export function stampOf(view: RoomView | null): string {
  if (!view) return "";
  const card = view.me.card;
  return [view.phase, view.round, card?.role ?? "", card?.word ?? ""].join("|");
}

const NEWEST_ONLY = new Set(["vote.cast", "mrwhite.guess", "profile.update"]);

/** Holds actions until the server can take them. */
export class ActionOutbox {
  private items: { message: ClientMessage; stamp: string }[] = [];

  add(message: ClientMessage, stamp: string): void {
    if (NEWEST_ONLY.has(message.type)) {
      this.items = this.items.filter((item) => item.message.type !== message.type);
    }
    // A second tap on the same button is one request, not two
    const same = JSON.stringify(message);
    this.items = this.items.filter((item) => JSON.stringify(item.message) !== same);
    this.items.push({ message, stamp });
  }

  /** Empties the box, returning only what still belongs to the current phase. */
  drain(stamp: string): ClientMessage[] {
    const due = this.items.filter((item) => item.stamp === stamp).map((item) => item.message);
    this.items = [];
    return due;
  }

  clear(): void {
    this.items = [];
  }
}
