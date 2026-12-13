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
| `functions/` | The access server (Cloudflare). Already split by job; see below | `functions/api/drive.js` |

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

13. **Never read, edit or commit password or secret files** (`.env`, `.dev.vars`, keys, credentials). None belong in this repo.
14. **Never upload files with commands** (`scp`, `rsync`, `curl -F`/`-T`, `wget --post-file`, cloud copy). Code leaves only through `git push` to this repo.

Both are enforced by deny rules in `.claude/settings.json`. Add to that list; don't remove from it.

## Status

The game is still one big `index.html` (see `Docs/AUDIT.md`). New code follows these rules now. Old code moves into folders in the steps listed in the audit, one step per pull request, with checks passing after each.

---

# How the code works today

## What this is

TP Circuit Trainer: a browser game for practising the Singapore Traffic Police driving test circuit. The game is **one file, `index.html`** (HTML + CSS + several inline `<script>` blocks, no build step, no framework). A small access server on **Cloudflare Pages Functions + D1** decides who may play: 10 free drives per confirmed email, then paid tokens (feature 001, see `Docs/feature/001-subscription-access-token/`). The server never changes how the game works.

Hosting is moving from GitHub Pages (https://thinking-cookie.github.io/TP-simulator/, still serving `main` until the switch) to Cloudflare Pages on the owner's domain. All work for feature 001 stays on the branch `feat/001-subscription-access` until the owner approves the merge at the switch.

## Commands

```sh
npm ci && npx playwright install chromium   # one-time setup
npm run check                               # browser checks of the game (index.html as a file, test mode)
npm run check:server                        # access server checks: wrangler pages dev on a fresh local D1 (DEV_MODE)
npm run dev                                 # full site locally: build dist/, apply schema, wrangler pages dev (admin key: local-admin)
node tests/checks.mjs <path-or-url>         # browser checks against another page
```

There is no lint or single-test runner: `tests/checks.mjs` and `tests/server.mjs` are scripts of sequential `check(name, fn)` calls. To run just one, temporarily comment out the others. Screenshots go to `tests/screenshots/` (gitignored). To play without the server, open `index.html` in a browser (no drive limit when opened as a file); add `?test=1` for test mode.

`npm run build:site` (`scripts/build-site.mjs`) makes `dist/updates.html` (the public "What's new" page) from `CHANGELOG.md` with `scripts/changelog-page.mjs`, and copies only the published files into `dist/`: `index.html`, `start.html`, `confirm.html`, `paid.html`, `privacy.html`, `admin.html`, `404.html`, `_routes.json`, `screenshots/`. It does not change the game. `test/`, `Docs/`, `tests/` are never published.

CI (`.github/workflows/checks.yml`) runs both check suites on every PR, on main and on `feat/**`. `deploy.yml` still publishes main to GitHub Pages until the switch (task T092 deletes it).

## Architecture of `index.html`

Script blocks, in order:
1. **`TP_TEST` flag** — `?test=1` sets `window.TP_TEST`.
2. **Launch notice** — a banner about the move; shows only when `LAUNCH_DATE` and `NEW_URL` are set; removed at the switch.
3. **Access** (`window.tpAccess`) — the status line (free drives left / access end date, Sign out), the `#lock` screen, and `drive(why)`, which asks `POST /api/drive` at each new drive. A refusal opens `#lock`; no answer (no connection) lets the drive go ahead. In test mode or when opened as a file it is a stub that never calls the server (test mode records calls in `tpAccess._calls`).
4. **Game engine** (the largest script block, one IIFE). Find your way around it by grepping its `// ---------- Section ----------` headers rather than by line numbers. Key pieces:
   - `MAPS` (`circuit`, `cdc`): two maps share one engine. Each map's `build()` sets module-level globals (`RECTS`, `CRANK`, `PAR_LOT`, `ZONES`, `APPROACH`, `ORDER`, `ROUTE`, `ROAD`, …). `loadMap(id)` calls `build()` then rebuilds the collision mask, minimap, lamps, road features and 3D kerbs.
   - The collision mask is the single source of truth for kerbs: kerb hits, minimap and the 3D kerbs in the driver's view are all derived from it.
   - Game state lives in `S` (`newState()`/`restart()`). `simStep(dt)` is one tick: `physics` → `rules` (course scoring) → `trafficStep`/`roadRules` (CDC map only, when `ROAD` is set) → `updateGuide`. `frame()` drives it via `requestAnimationFrame`; rendering (`render`, driver's seat view, sidebar `updatePanel`) is separate from simulation.
   - All scoring goes through `addDemerit(n, text)`. Penalties off (`penalties=false`, `S.practice`) logs faults at 0 points and turns immediate fails into "WOULD FAIL".
   - **Drive counting** (`countDrive`) is called at the entry points, not inside `restart()`: first start, `userRestart`, `retryCheckpoint`, `jumpTo`; map/gearbox switches count only if the car has moved (`S.car.dist > 0.5`). Keep new restart paths counted.
   - **Test mode hooks** (`window.__tp`, only with `?test=1`): `state/info/press/release/step/restart/jumpTo/place/loadMap/setPenalties/setTraffic/setGearbox/demerit`. Setting `__tp.manual = true` stops the frame loop so only `step()` advances time (deterministic). Checks rely on these; keep them working when changing internals, and keep them absent without `?test=1`.
5. **Controls tutorial** popup (`#tut`).
6. **Feedback popup** (`window.tpFeedback`) — forced open from the 2nd restart until sent once; no close button by design.
7. **Session tracker** (`window.tpTrack`) — sends per-course retries/fails/time to the same Google Form on tab hide/leave.

Modal popups (lock, tutorial, feedback, "What's new" `#news` / `window.tpNews` in the Access script, which loads the `/updates` page) pause the game via `tutOpen()` and must stop key events reaching the car.

Persistent settings use `localStorage` keys prefixed `tp-` (`tp-map`, `tp-penalties`, `tp-night`, `tp-traffic`, `tp-gearbox`, `tp-beginner`, `tp-tut-hide`, `tp-restarts`, `tp-fb-done`, `tp-notice-seen`) plus `sfx-muted`. `tp-player` (old name box) is no longer read.

**Google Form**: feedback and tracker post to one Form (`entry.*` field IDs in code) with an anonymous account label from `tpAccess.label()` (`trial-xxxxxx` / `paid-xxxxxx`), never the email or token. Test mode must send nothing to it — a check enforces this, and checks abort all `docs.google.com` requests.

## Access server (`functions/`, Cloudflare Pages Functions)

- `functions/_middleware.js` — the gate. `/`, `/index`, `/index.html` are served only to a trial session with drives left or a valid paid session; otherwise redirect to `/start?r=<reason>`. `?test=1` only for paid or admin sessions. Everything else passes through; unknown paths get `404.html` (it must exist, or Pages serves the game for any path).
- `functions/api/` — `signup`, `verify` (6-digit code, or backup link via `confirm.html`'s button), `drive`, `me`, `login` (token), `logout`, `plans`, `admin/*` (behind its own `_middleware.js`: admin session + same-origin; `admin/orders` lists online orders), `checkout` + `checkout/status` (feature 004: start a payment, then sign in on `/paid`), `pay/[provider]` (the payment company's webhooks, e.g. `/api/pay/stripe`; signature only), `dev/lastmail` and `dev/pay` (DEV_MODE only).
- `functions/lib/` — `access.js` (sessions, `resolveAccess`), `cookies.js` (HMAC-signed cookies), `util.js` (time, IP, codes), `email.js` (normalising, one trial per mailbox), `disposable.js`, `ratelimit.js`, `mail.js` (Resend), `plans.js` (plan list, prices in cents, trial size, device limit), `orders.js` (feature 004: orders, issue-or-extend a token by email, refunds; provider-neutral), `pay/` (payment adapters: `index.js` is the boundary and documents the four functions an adapter has; `stripe.js` over REST with fetch; `fake.js` for DEV_MODE checks). To add a provider: a new adapter file, listed in `pay/index.js`, plus `PAY_PROVIDER`.
- D1 schema in `schema.sql`; upgrades of existing databases in `migrations/NNNN_*.sql` (apply to preview and production before deploying code that needs them). A paid order is fulfilled once: one D1 batch guarded by `status = 'pending'`, amount checked against the order. Counting must stay atomic (single `UPDATE … WHERE used < 10`, single `INSERT … SELECT … WHERE count < 2`).
- Server-side errors never let a trial drive through; paying learners are never blocked by an outage.
- Secrets set in Cloudflare, never in the repo: `SESSION_SECRET`, `ADMIN_KEY`, `RESEND_API_KEY`. Plain variables live in `wrangler.toml` (`[vars]` for production, repeated in `[env.preview.vars]`) and take effect on the next deploy: `MAIL_FROM`, `SHOW_PLANS` (`"0"` hides the plan list and prices from learners; `/admin` still gets them), `PAYMENTS` (`"1"`: learners buy online, Buy buttons replace TikTok; production stays `"0"` until the owner switches it on) and `PAY_PROVIDER` (`stripe`). Stripe secrets: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (test keys on preview, live on production). Never put `DEV_MODE` in `wrangler.toml` (its vars apply to production): it enables test-only headers (`x-test-ip`, `x-test-now-offset`) and `/api/dev/lastmail`.

## Other folders

- `test/index.html` is an older fork of the game. Its steering-wheel support is now in the main game (#9), so it is due for deletion (audit step 7). Not published, not kept in sync; don't edit it unless asked. (`tracking-test/` was deleted in audit step 1.)
- `Docs/feature/` — spec-driven development (SDD). Each feature gets a folder `NNN-name/` with `spec.md` → `plan.md` → `tasks.md`, made by `/spec`, `/plan`, `/tasks` and built by `/implement` (`.claude/commands/`). Templates in `Docs/feature/_templates/`. When a feature has a folder, its spec and plan are the source of truth for scope. One branch per feature; nothing merges into `main` without the owner's go-ahead.
- `.claude/commands/triage.md` — `/triage` workflow for sorting player feedback into a private Ops Board doc (read-only on sources; never copy player names or quotes into docs or issues).

## Conventions

- Demerit values follow the TP Class 3A assessment checklist; road-rule values on the CDC map follow BTT's guide. When changing scoring, also update the README demerit tables, the in-game controls popup / Fault rules card, and `CHANGELOG.md`.
- User-facing changes get an entry in `CHANGELOG.md`, written in plain language for players. Only sections headed with a date (`## 2026-12-05`, optionally `## 2026-12-05: title`) appear on the public `/updates` page, numbered Version 1, 2, … from the oldest; work not yet deployed stays under `## Unreleased …` until it is released, then gets the deploy date.
- Must work on phones: checks assert no horizontal scroll, and that the feedback Send button and the lock screen's buttons are reachable on an iPhone 13 viewport.
