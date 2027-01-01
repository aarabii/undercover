import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Starts a new release: bun run release <big|feature|fix> "Operation Name"
// docs/versioning.md explains which of the three to choose.

const ROOT = join(import.meta.dir, "..");
const NOTES = join(ROOT, "apps/web/src/lib/patchNotes.ts");
const CHANGELOG = join(ROOT, "CHANGELOG.md");
const REPO = "https://github.com/aarabii/undercover";

export type Kind = "big" | "feature" | "fix";
const KINDS: Kind[] = ["big", "feature", "fix"];

export function nextVersion(current: string, kind: Kind): string {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(current);
  if (!match) throw new Error(`"${current}" is not a version like 2.1.0.`);
  const [big, feature, fix] = match.slice(1).map(Number);
  if (kind === "big") return `${big + 1}.0.0`;
  if (kind === "feature") return `${big}.${feature + 1}.0`;
  return `${big}.${feature}.${fix + 1}`;
}

/** The version players see now: the first one in patchNotes.ts. */
export function currentVersion(notes: string): string {
  const match = /version: "v(\d+\.\d+\.\d+)"/.exec(notes);
  if (!match) throw new Error("patchNotes.ts has no version in it.");
  return match[1];
}

/** Marks text that still has to be written. The quote keeps it apart from a name like "Operation TODO". */
export const UNFINISHED = '"TODO:';

/** Puts an unfinished entry on top. The tests fail until its TODOs are written. */
export function addPatchNotes(notes: string, version: string, name: string, month: string, kind: Kind): string {
  if (notes.includes(UNFINISHED)) throw new Error("The newest patch notes still have a TODO. Finish that release first.");
  const start = "export const PATCH_NOTES: PatchRelease[] = [\n";
  if (!notes.includes(start)) throw new Error("patchNotes.ts has no PATCH_NOTES list.");
  const entry = `  {
    version: "v${version}",
    date: ${JSON.stringify(month)},
    title: ${JSON.stringify(name)},
    summary: "TODO: one or two sentences for players.",
    items: [{ type: "${kind === "fix" ? "fixed" : "new"}", text: "TODO: what changed, in words a player would use." }],
  },
`;
  // A function, because "$" has a meaning in a replacement string
  return notes.replace(start, () => start + entry);
}

/** The heading on a line of its own, so that an entry may mention it. */
export const UNRELEASED = /^## \[Unreleased\][ \t]*\n/m;

/** Moves everything under Unreleased to the new version, and leaves Unreleased empty. */
export function cutChangelog(changelog: string, version: string, day: string): string {
  const heading = UNRELEASED.exec(changelog);
  if (!heading) throw new Error("CHANGELOG.md has no Unreleased section.");
  const before = changelog.slice(0, heading.index);
  const after = changelog.slice(heading.index + heading[0].length);
  const unreleased = after.split(/^(?:## |\[Unreleased\]:)/m)[0];
  if (!/^- /m.test(unreleased)) throw new Error("Nothing is listed under Unreleased in CHANGELOG.md. Write down what changed first.");

  const compare = /^\[Unreleased\]: .*$/m;
  if (!compare.test(after)) throw new Error("CHANGELOG.md has no [Unreleased] link at the bottom.");
  const links = `[Unreleased]: ${REPO}/compare/v${version}...HEAD\n[${version}]: ${REPO}/releases/tag/v${version}`;
  return `${before}## [Unreleased]\n\n## [${version}] - ${day}\n${after.replace(compare, links)}`;
}

function main([kind, name, ...extra]: string[]): void {
  if (!KINDS.includes(kind as Kind) || !name?.trim() || name.startsWith("-") || extra.length > 0) {
    throw new Error('Use it like this: bun run release feature "Operation Night Shift" (big, feature or fix)');
  }
  const notes = readFileSync(NOTES, "utf8");
  const changelog = readFileSync(CHANGELOG, "utf8");
  const version = nextVersion(currentVersion(notes), kind as Kind);
  const today = new Date();
  const month = today.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const day = today.toLocaleDateString("en-CA");

  // Both are worked out before either is saved, so a mistake never leaves only one of them changed
  const newNotes = addPatchNotes(notes, version, name.trim(), month, kind as Kind);
  const newChangelog = cutChangelog(changelog, version, day);
  writeFileSync(CHANGELOG, newChangelog);
  try {
    writeFileSync(NOTES, newNotes);
  } catch (error) {
    writeFileSync(CHANGELOG, changelog);
    throw error;
  }

  console.log(`Started v${version}, "${name.trim()}".

1. Write the TODOs at the top of apps/web/src/lib/patchNotes.ts, with one item for each change.
2. Check it: bun run test
3. Commit it and merge it to master.
4. When it is on master, mark it on GitHub:
   git checkout master
   git pull
   git tag v${version}
   git push origin v${version}`);
}

if (import.meta.main) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
}
