import { expect, test } from "bun:test";
import { MAX_NAME_LENGTH } from "@game/types";
import { AGENT_CODENAMES } from "../../apps/web/src/lib/nickname";

test("random names are all different and fit the name field", () => {
  expect(new Set(AGENT_CODENAMES.map((name) => name.toLowerCase())).size).toBe(AGENT_CODENAMES.length);
  expect(AGENT_CODENAMES.filter((name) => name.length > MAX_NAME_LENGTH)).toEqual([]);
});
