# Code audit — 2026-12-04

## Verdict

The game works and is tested (14/14 checks pass). But it is hard to change safely. Almost everything is in one 3,268-line file, and two older copies of the game sit beside it.

## What we have

| File | Lines | Size | What it is |
|---|---|---|---|
| `index.html` | 3,268 | 299 KB | The whole live game: page, styles, physics, maps, drawing, sound, popups, tracking |
| `test/index.html` | 3,551 | — | Old copy of the game plus steering-wheel support |
| `tracking-test/index.html` | 3,188 | — | Old copy used to trial session tracking |
| `tests/checks.mjs` | 154 | — | 14 automated browser checks, run on every PR |

Inside `index.html`, one script block runs from line 418 to 2890: **2,470 lines** sharing about 60 loose variables (`S`, `MAP`, `ctx`, `night`, ...).

## Problems, worst first

1. **Copies of the game.** `test/` and `tracking-test/` are full copies. Fixes to `index.html` never reach them. `test/` already lacks the report card, penalties toggle and parking timer. `tracking-test/` is now obsolete: tracking moved into the main game on 2026-12-01.
2. **One giant file.** 11× the 300-line limit. Any change means scrolling through code for maps, sound, physics and popups at once. Two people (or two AI sessions) editing it will clash.
3. **Saving is scattered.** 13 storage keys (`tp-map`, `tp-night`, `tp-player`, `sfx-muted`, ...) are read and written in 24 places. The Google Form address appears 3 times. Rename one key and something silently resets.
4. **Long lines hide size.** One line is 58 KB of sound data. 13 others are 300–950 characters. The real code is bigger than the line count says.
5. **Maps mixed with engine.** Both maps (lines 1177–1375) sit in the middle of the engine. Adding a third map means editing the engine file.
6. **Very long functions.** `renderDriver` (driver's-seat view) is 311 lines on its own. `rules` is 94, `physics` 47.
7. **Small bug:** a stray `</style>` on line 14 with no opening tag. Harmless now, but confusing.

## What is already good

- Automated checks on every PR, plus PR previews.
- Test mode (`?test=1`) lets checks drive the car without sending data.
- Comments are in plain English and explain why.
- Changelog and README are kept up to date.

## Do your rules fix it?

Yes, mostly. They fix problems 2, 3, 5 and 6 directly. They needed five additions to fit this project (now in `CLAUDE.md`):

| Gap | Added rule |
|---|---|
| Copies of the game (problem 1) aren't covered | One copy of the game. Experiments go behind a URL switch or a branch |
| Long lines dodge the 300-line limit (problem 4) | No line over 160 characters. Sound data in its own file, exempt |
| "pages / components / data" doesn't cover the driving engine or maps | Added `game/`, `maps/`, `assets/` |
| Splitting a file whose parts share 60 loose variables will break it | Shared game state lives in one place, `game/state.js` |
| Splitting could break "double-click to open" | No build step. Plain `<script src>` tags, not modules |

Plus: run `npm run check` before every push, and add a check for each new feature.

## Plan to get there

One step per pull request. Checks must pass after each. No player-facing change.

| Step | Work | Risk |
|---|---|---|
| 1 | Delete `tracking-test/`. Fix the stray `</style>` | Very low |
| 2 | Move CSS to `styles/` (3–4 files) and sound data to `assets/sounds.js` | Low |
| 3 | Move saving and loading into `data/settings.js` and `data/form.js` | Low |
| 4 | Move popups into `pages/`: name box, feedback, controls map, end screen | Low |
| 5 | Move each map into `maps/` | Medium |
| 6 | Create `game/state.js`, then split the engine: physics, rules, traffic, sound, drawing, driver view | Medium–high |
| 7 | Rebuild steering-wheel support from `test/` on top of the new files, behind `?wheel=1`. Then delete `test/` | Medium |

Step 6 is the big one. It goes in several small PRs, one area at a time.

After the split, the README line "Download `index.html` and open it" becomes "Download the folder and open `index.html`".
