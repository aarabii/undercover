# Versions

One number for the whole project: the one in the website's footer. It looks like `2.1.3`, and each part answers a question.

| Part | It goes up when | Ask yourself | Example |
|---|---|---|---|
| **Big** `2.0.0` | The game looks or plays differently | Would a regular player stop and say "wait, what happened?" | The redesign, a new role, new rules for winning |
| **Feature** `2.1.0` | Players get something new | Is there something to show a friend? | A new word category, a new lobby setting |
| **Fix** `2.1.1` | Something that was wrong now works | Would a player only notice because a problem is gone? | A stuck button, a typo, a slow screen |

When a part goes up, the parts after it go back to 0: after `2.1.3` comes `2.2.0` or `3.0.0`.

- **Two kinds at once?** The bigger one wins. A new setting and three fixes make a Feature.
- **Nothing a player could notice?** Tests, docs and tidying need no release. List them under Unreleased and they go out with the next one.
- **Every release gets a name**, like a case file: "Operation Frosted Glass". It is easier to remember than a number.

## While you work

Add a line under `## [Unreleased]` in [`CHANGELOG.md`](../CHANGELOG.md) with every change, in the same commit.

## When you release

```bash
bun run release feature "Operation Night Shift"
```

Commit your changelog lines first, then run this from the main folder of the project. Use `big`, `feature` or `fix`. It works out the next number, moves the Unreleased lines to it, and puts a new entry on top of [`patchNotes.ts`](../apps/web/src/lib/patchNotes.ts). Then:

1. Write that entry for players, with one item for each change. An item is `new`, `improved`, `fixed` or `security`. The tests fail while anything still says TODO.
2. Run `bun run test`, commit, and merge to `master`.
3. Once it is on `master`, mark the release on GitHub, with the number the command gave you:

   ```bash
   git checkout master
   git pull
   git tag v2.1.0
   git push origin v2.1.0
   ```

**Wrong kind or name?** Before committing, put both files back and run it again: `git restore CHANGELOG.md apps/web/src/lib/patchNotes.ts`.

**Changed the server too?** It does not go live with the website. Run the deploy workflow on GitHub, before the website goes out. See [Self-Hosting](./self-hosting.md).

## Good to know

- The website reads its version from the top of `patchNotes.ts`. There is no second place to change.
- `tests/web/versions.test.ts` checks that the newest version is the same in the patch notes and the changelog, and that the numbers only go up.
- The `version` in each `package.json` means nothing. Those packages are never published.
- Before 2.0.0 the changelog counted separately. Its "0.1.0" is the release the website calls 1.2.0, and it carries that number now.
