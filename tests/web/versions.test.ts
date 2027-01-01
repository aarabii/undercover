import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { CURRENT_VERSION, PATCH_NOTES } from "../../apps/web/src/lib/patchNotes";
import { addPatchNotes, currentVersion, cutChangelog, nextVersion, UNFINISHED, UNRELEASED } from "../../scripts/release";

// Keeps the version system described in docs/versioning.md honest.

const ROOT = `${import.meta.dir}/../..`;
const changelog = readFileSync(`${ROOT}/CHANGELOG.md`, "utf8");
const notes = readFileSync(`${ROOT}/apps/web/src/lib/patchNotes.ts`, "utf8");
const parts = (version: string) => version.replace("v", "").split(".").map(Number);

describe("versions", () => {
  test("every release has a proper number, and they only go up", () => {
    for (const { version } of PATCH_NOTES) expect(version).toMatch(/^v\d+\.\d+\.\d+$/);
    const numbers = PATCH_NOTES.map(({ version }) => version);
    const sorted = [...numbers].sort((a, b) => {
      const [x, y] = [parts(a), parts(b)];
      return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
    });
    expect(numbers).toEqual(sorted);
    expect(new Set(numbers).size).toBe(numbers.length);
  });

  test("the changelog's newest release is the one on the website", () => {
    const newest = /^## \[?(\d+\.\d+\.\d+)\]? - \d{4}-\d{2}-\d{2}$/m.exec(changelog)?.[1];
    expect(`v${newest}`).toBe(CURRENT_VERSION);
  });

  test("the patch notes are finished", () => {
    expect(notes.includes(UNFINISHED)).toBe(false);
    for (const release of PATCH_NOTES) {
      expect(release.title && release.summary && release.date).toBeTruthy();
      expect(release.items.length).toBeGreaterThan(0);
    }
  });
});

describe("bun run release", () => {
  test("works out the next number", () => {
    expect(nextVersion("2.1.3", "big")).toBe("3.0.0");
    expect(nextVersion("2.1.3", "feature")).toBe("2.2.0");
    expect(nextVersion("v2.9.9", "fix")).toBe("2.9.10");
    expect(() => nextVersion("2.1", "fix")).toThrow();
  });

  test("starts a new entry on top of the patch notes, whatever the name is", () => {
    const next = addPatchNotes(notes, "9.0.0", `Operation "$&" $1 TODO`, "May 2027", "feature");
    expect(currentVersion(next)).toBe("9.0.0");
    expect(next).toContain(String.raw`title: "Operation \"$&\" $1 TODO"`);
    // Compared as true or false, or a failure would print both files
    expect(next.endsWith(notes.slice(notes.indexOf('version: "v')))).toBe(true);
    expect(() => addPatchNotes(next, "9.0.1", "Again", "May 2027", "fix")).toThrow(/TODO/);

    // Once it is written, a name with TODO in it does not get in the way
    const written = next.replaceAll(UNFINISHED, '"');
    expect(addPatchNotes(written, "9.0.1", "Again", "May 2027", "fix")).toContain('items: [{ type: "fixed"');
  });

  test("moves what is under Unreleased, and refuses when there is nothing", () => {
    const pending = changelog.replace(UNRELEASED, "## [Unreleased] \n\n### Fixed\n\n- A thing under ## [Unreleased]\n");
    const cut = cutChangelog(pending, "9.0.0", "2027-05-01");
    expect(cut).toContain("## [Unreleased]\n\n## [9.0.0] - 2027-05-01\n\n### Fixed\n\n- A thing under ## [Unreleased]\n");
    expect(cut).toContain("[Unreleased]: https://github.com/aarabii/undercover/compare/v9.0.0...HEAD\n[9.0.0]: ");
    expect(cut.match(/^\[Unreleased\]: /gm)).toHaveLength(1);
    expect(() => cutChangelog(cut, "9.0.1", "2027-05-02")).toThrow(/Nothing is listed/);
  });
});
