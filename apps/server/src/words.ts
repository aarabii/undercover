import type { WordBank } from "@game/engine";
import { getWordPair } from "@game/words";

/** The engine's view of @game/words: pure, and drawing from the injected RNG. */
export class ServerWordBank implements WordBank {
  getWordPair = getWordPair;
}
