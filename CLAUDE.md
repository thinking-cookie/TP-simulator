# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

TP Circuit Trainer: a browser game for practising the Singapore Traffic Police driving test circuit. The whole site is **one file, `index.html`** (HTML + CSS + several inline `<script>` blocks, no build step, no framework, no backend). Live at https://thinking-cookie.github.io/TP-simulator/ via GitHub Pages. `package.json` exists only for the Playwright checks.

## Commands

```sh
npm ci && npx playwright install chromium   # one-time setup
npm run check                               # run all browser checks against index.html
node tests/checks.mjs <path-or-url>         # run checks against another page, e.g. a PR preview URL
```

There is no lint, build, or single-test runner: `tests/checks.mjs` is one script of sequential `check(name, fn)` calls. To run just one, temporarily comment out the others. Screenshots go to `tests/screenshots/` (gitignored). To play locally, open `index.html` in a browser; add `?test=1` for test mode.

CI (`.github/workflows/checks.yml`) runs `npm run check` on every PR and on main. `deploy.yml` publishes main at the Pages root and each open PR at `/preview/pr-<n>/` (only when repo variable `PREVIEWS` is `on`), and strips `tests/`, `.github/`, `package*.json` from the deployed site.

## Architecture of `index.html`

Script blocks, in order:
1. **`TP_TEST` flag** — `?test=1` sets `window.TP_TEST`.
2. **Name gate** — asks for a player name and posts it to a Google Form; never blocks play; skipped in test mode.
3. **Game engine** (the largest script block, one IIFE). Find your way around it by grepping its `// ---------- Section ----------` headers rather than by line numbers. Key pieces:
   - `MAPS` (`circuit`, `cdc`): two maps share one engine. Each map's `build()` sets module-level globals (`RECTS`, `CRANK`, `PAR_LOT`, `ZONES`, `APPROACH`, `ORDER`, `ROUTE`, `ROAD`, …). `loadMap(id)` calls `build()` then rebuilds the collision mask, minimap, lamps, road features and 3D kerbs.
   - The collision mask is the single source of truth for kerbs: kerb hits, minimap and the 3D kerbs in the driver's view are all derived from it.
   - Game state lives in `S` (`newState()`/`restart()`). `simStep(dt)` is one tick: `physics` → `rules` (course scoring) → `trafficStep`/`roadRules` (CDC map only, when `ROAD` is set) → `updateGuide`. `frame()` drives it via `requestAnimationFrame`; rendering (`render`, driver's seat view, sidebar `updatePanel`) is separate from simulation.
   - All scoring goes through `addDemerit(n, text)`. Penalties off (`penalties=false`, `S.practice`) logs faults at 0 points and turns immediate fails into "WOULD FAIL".
   - **Test mode hooks** (`window.__tp`, only with `?test=1`): `state/info/press/release/step/restart/jumpTo/place/loadMap/setPenalties/setTraffic/setGearbox/demerit`. Setting `__tp.manual = true` stops the frame loop so only `step()` advances time (deterministic). Checks rely on these; keep them working when changing internals, and keep them absent without `?test=1`.
4. **Controls tutorial** popup (`#tut`).
5. **Feedback popup** (`window.tpFeedback`) — forced open from the 2nd restart until sent once; no close button by design.
6. **Session tracker** (`window.tpTrack`) — sends per-course retries/fails/time to the same Google Form on tab hide/leave.

Modal popups (gate, tutorial, feedback) pause the game via `tutOpen()` and must stop key events reaching the car.

Persistent settings use `localStorage` keys prefixed `tp-` (`tp-map`, `tp-penalties`, `tp-night`, `tp-traffic`, `tp-gearbox`, `tp-beginner`, `tp-player`, `tp-tut-hide`, `tp-restarts`, `tp-fb-done`) plus `sfx-muted`.

**Google Form**: name gate, feedback and tracker all post to one Form (`entry.*` field IDs in code). Test mode must send nothing to it — a check enforces this, and checks abort all `docs.google.com` requests.

## Other folders

- `test/index.html` and `tracking-test/index.html` are older experimental forks of the game (steering-wheel support, tracking prototype), deployed as-is with `noindex`. They are not kept in sync with `index.html`; don't edit them unless asked.
- `.claude/commands/triage.md` — `/triage` workflow for sorting player feedback into a private Ops Board doc (read-only on sources; never copy player names or quotes into docs or issues).

## Conventions

- Demerit values follow the TP Class 3A assessment checklist; road-rule values on the CDC map follow BTT's guide. When changing scoring, also update the README demerit tables, the in-game controls popup / Fault rules card, and `CHANGELOG.md`.
- User-facing changes get a dated entry in `CHANGELOG.md`, written in plain language for players.
- Must work on phones: checks assert no horizontal scroll and that the feedback Send button is reachable on an iPhone 13 viewport.
