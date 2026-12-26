---
name: dead-code
description: Finds dead code in the Marusia game, reports it in three categories, and removes what the user approves through a branch from develop and a pull request. Covers unused imports, functions, exports, types, files, npm packages, images and CSS, unreachable or commented-out code, deprecated functions and circular imports. Use it whenever the user asks to find or clean up dead, unused, unreachable, leftover or legacy code, asks what can be deleted, whether something is still used, or how to make the code or build smaller, even if they never say "dead code".
---

# Dead code

Find code the game no longer needs, prove it, show the list, and remove only what the user approves.

A wrong removal here is easy to miss. The page finds its elements by text (`[data-${name}]`) and builds class names from variables (`prompt ${paw}`), so a bad removal can pass the build and every test and break only in the browser. That is why each find is checked by hand and the user decides.

## Options

| Call | Effect |
| --- | --- |
| no arguments | The whole game |
| a folder, such as `src/features/dreams` | Report only finds in that folder. Still look for uses everywhere |
| `--safe-only` | Report and offer only Safe to Remove |
| `--include-tests` | Also look for dead helpers and data inside test files |

## 1. Get the current code

Work in a separate checkout of `develop`, never in the user's folder: it may hold unfinished work, and another session may be editing it.

```bash
git fetch origin
git worktree add --no-track -b dead-code/<YYYY-MM-DD> ../<repo>-worktrees/dead-code-<YYYY-MM-DD> origin/develop
cd ../<repo>-worktrees/dead-code-<YYYY-MM-DD> && npm ci
```

If the date is taken, add `-2`. If this is not a git repository or `origin/develop` is missing, stop and tell the user. Don't fall back to `main`: it holds only the published build.

Run the three checks from step 5 once before touching anything, and note the size of `dist/` (`du -sk dist`). If they already fail, tell the user, because later failures could not be told apart from this one.

## 2. Scan

```bash
bash .claude/skills/dead-code/scripts/scan.sh [folder] [--include-tests]
```

It runs all scans at once and takes a few seconds. `knip` and the assets scan always cover the whole project, so for a folder keep only the finds inside it.

If `knip` reports an obviously live package or many live files, its entry points in `knip.json` are out of date. Fix those first instead of reporting the noise.

## 3. Check every find

Tools give leads, not proof. For each one, search for the name as text:

```bash
grep -rnw --exclude-dir=node_modules --exclude-dir=dist -- '<name>' src index.html docs openspec public
```

Then search the user's folder (the first line of `git worktree list`) in the files that `git status --porcelain` shows as changed or new. Unfinished work may already use something that looks dead in `develop`.

What the leads usually mean:

| Lead | Read it as |
| --- | --- |
| Export listed only in "knip without tests", and used in its own file | Alive. The tests need the `export`. Leave it out of the report |
| Export listed only in "knip without tests", and not used in its own file | Only tests use it: Potentially Unused |
| Export listed in both, and used in its own file | The code is alive, only the word `export` is extra: Review Required |
| Field that is "never read, but the name appears inside a string" | Often alive: shader uniforms (`uGaze`) and lookup tables work this way. Read the string |
| `no-unnecessary-condition` | Often a useful guard. TypeScript trusts array indexes and does not see changes made in callbacks. Report it only if you can explain why the branch can't run |
| Side effects | `const x = start()` may have an unused `x` and a needed `start()`. Keep the call |
| Image or file used only by a script or page that people run by hand | The game doesn't use it, a manual tool does: Potentially Unused |

Also read the files in scope for what no tool sees: branches for states that no longer exist, parameters that always get the same value, features created but never triggered.

## 4. Report and ask

Put each find in exactly one category:

- **Safe to Remove**: nothing refers to it in code, tests, the page, docs or specs. This includes exports: the game is not a library, so nobody outside can import them. Commented-out code belongs here too, unless the comment says why it is kept.
- **Potentially Unused**: may be used through a name built from text, is used only by tests or a manual tool, belongs to an unfinished task in `openspec/changes/*/tasks.md`, is marked `TEMP`, or is used in the user's uncommitted work.
- **Review Required**: exported but not imported anywhere. Either only its own file uses it, or a feature's `index.ts` offers it and nobody takes it.

Three finds are not plain removals. A package in the wrong section gets moved. Circular imports are only reported, because fixing them means restructuring code. A deprecated function that still has callers is only reported, with the callers.

Use this layout, and leave out empty sections:

```markdown
# Dead code report: <whole game or folder>

| Category | Finds | Lines |
| --- | --- | --- |
| Safe to Remove | 0 | 0 |
| Potentially Unused | 0 | 0 |
| Review Required | 0 | 0 |

Build size now: 0 KB. Commit: <short sha of develop>

## Safe to Remove
### Functions
- `src/shared/angle.ts:12` `oldTurn()`: nothing calls it, not mentioned in docs or specs. Remove the function.

## Potentially Unused
## Review Required
## Dependencies
## Commented-out code
- `src/app/main.ts:40-52` (13 lines): old camera code
```

Number the finds so the user can answer "1–8 and 12". Say what is likely to shrink: Vite already leaves unused exports out of the build, so removing them makes the source smaller but hardly changes the game's size.

Then ask what to remove, and say that a yes also means commits, a push and a pull request into `develop`. Change nothing before the answer. An answer such as "remove the safe ones" covers only that category.

If there is nothing to remove, or the user wants only the report, remove the checkout (`git worktree remove <folder>`) and its branch.

## 5. Remove in small batches

Start with Safe to Remove. One batch is one kind of removal, such as unused exports or unused styles. When something goes, take what only it needed as well: imports, helpers, types, its lines in `index.ts`, and its test if the user approved that. Delete files with `git rm <exact path>`, one plain command per batch, so git can bring them back. Change packages with `npm uninstall` or `npm install --save-prod/--save-dev`, so the lock file follows.

After each batch run the checks. They don't depend on each other, so run them at the same time:

```bash
(npm run build > build.log 2>&1; echo "build $?") & (npm run lint > lint.log 2>&1; echo "lint $?") & (npm test > test.log 2>&1; echo "test $?") & wait
```

Keep the logs outside the checkout, so they are never committed.

- **All pass**: commit the batch. The message says what went and why it was dead, in the language of `git log`.
- **Something fails**: undo the batch with `git restore --staged --worktree .` (and `npm ci` if packages changed), then retry it in halves to find the item that is needed. Leave that item out and report what broke. Don't change other code to make a removal pass.

Then scan again, because a removal can leave new dead code behind. New finds go back to the user before they are removed.

## 6. Final check

1. The three checks on the whole branch, plus `OPENSPEC_TELEMETRY=0 openspec validate --all --strict`.
2. If `docs/features/<feature>.md` mentions something that was removed, update it, in Belarusian like the rest of the docs.
3. If styles, `index.html`, images or anything that finds page elements changed, open the game with the dev server. Check that the panel, the hints and the buttons are there and that the console has no errors. The build can't show this.

## 7. Pull request

Only when everything passes:

```bash
git push -u origin dead-code/<YYYY-MM-DD>
gh pr create --base develop --head dead-code/<YYYY-MM-DD> --title "<title>" --body-file <file>
```

The description has: what was removed and why it was dead, the check results, lines removed, the size of `dist/` before and after, and what was left alone and why. The repository is public, so leave out local paths and personal details.

Never merge it and never push to `develop` or `main`. When the pull request is open, remove the checkout with `git worktree remove <folder>` and give the user the link.
