import { describe, test, expect } from "bun:test";
import { roomCodeFromPath } from "../../apps/web/src/lib/address";

describe("invite link", () => {
  test("survives punctuation that a chat app glued on", () => {
    for (const tail of ["", "/", ".", ")", "%20", "!"]) {
      expect(roomCodeFromPath(`/r/abc234${tail}`)).toBe("ABC234");
    }
  });

  test("is not found in a longer word", () => {
    expect(roomCodeFromPath("/r/ABC2345")).toBeNull();
    expect(roomCodeFromPath("/r/ABC234x")).toBeNull();
  });
});
