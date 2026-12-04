# Rules for this project

Read this before changing anything. Goal: a beginner can open any file and understand it, and a new feature never breaks an old one.

## Where things go

| Folder | What goes in it | Example |
|---|---|---|
| `pages/` | One screen or popup each | name box, feedback popup, controls map, end screen |
| `components/` | Pieces used by more than one screen | buttons, star rating, report card |
| `data/` | Saving and loading: browser storage, Google Form sending | `data/settings.js`, `data/form.js` |
| `game/` | The driving itself: car, physics, scoring, drawing | `game/physics.js`, `game/rules.js` |
| `maps/` | One file per map: shapes, courses, route | `maps/circuit.js`, `maps/cdc.js` |
| `assets/` | Sounds, images | `assets/sounds.js` |

`index.html` only loads the files. No game code in it.

## The rules

1. **Keep it readable for a beginner.** Plain names, plain comments. Say what a block does and why, not how.
2. **Screens go in `pages/`.**
3. **Shared pieces go in `components/`.**
4. **Saving and loading go in `data/`.** No other file touches `localStorage` or sends to the Google Form. Every storage key (`tp-map`, `sfx-muted`, ...) is listed once, in `data/settings.js`.
5. **One job per file.** If you need "and" to describe the file, split it.
6. **No file over 300 lines.** Flag it to the user when a file passes 250. Also no line over 160 characters, so the limit can't be dodged with long lines. Sound data (base64 text) goes in its own file in `assets/` and is the only thing exempt from these limits. It stays base64, not `.mp3` files, because the browser blocks loading `.mp3` into Web Audio when the page is opened by double-click.
7. **Before writing anything new, check if it already exists.** Search the code (`grep`) for the function, key or text first. Reuse it or extend it.

## Rules that keep it from breaking

8. **One copy of the game.** Never copy `index.html` to try something out. Put experiments behind a URL switch (like `?test=1`) or on a branch. Copies drift and miss fixes.
9. **Shared game state lives in one place** (`game/state.js`). Other files read and change it there, not through their own copies.
10. **No build step.** Load files with plain `<script src="...">` tags in a fixed order, not `type="module"`. The game must still open by double-clicking `index.html`.
11. **Run `npm run check` before every push.** All checks must pass. A new feature gets a new check in `tests/checks.mjs`.
12. **Log player-facing changes in `CHANGELOG.md`.**

## Safety rules

13. **Never read, edit or commit password or secret files** (`.env`, keys, tokens, credentials). None belong in this repo.
14. **Never upload files with commands** (`scp`, `rsync`, `curl -F`/`-T`, `wget --post-file`, cloud copy). Code leaves only through `git push` to this repo.

Both are enforced by deny rules in `.claude/settings.json`. Add to that list; don't remove from it.

## Status

The game is still one big `index.html` (see `docs/AUDIT.md`). New code follows these rules now. Old code moves into folders in the steps listed in the audit, one step per pull request, with checks passing after each.
