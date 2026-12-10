# Tasks: Subscription access with expiring tokens

- **Plan:** [plan.md](plan.md)
- **Updated:** 2026-12-04

Small, ordered steps. Each one leaves the game working. `[P]` marks a task that does not depend on the one before it. **[Owner]** marks a step only the owner can do (accounts, payments, confirmations); Claude prepares instructions for it.

**Branching (owner decision, 2026-12-04):**
- All work for this feature, Phases 0–2, happens on the one branch `feat/001-subscription-access`, created from `main`.
- **Nothing is merged into `main`** until the owner says so at the switch (T102). Work is tested on the branch's Cloudflare preview URL.
- `main` keeps serving today's game on GitHub Pages unchanged in the meantime.
- **Launch notice:** players only see the banner once it is on `main`. When the owner wants it live, the owner decides how it gets there (T005).

## Phase 0: Launch notice (ships first)
- [ ] T001 **[Owner]** Choose the domain name and the launch date (needed for the notice text). Domain: **tp-simulator.app** (2026-12-04, set as `NEW_URL`). Launch date: not decided yet.
- [x] T002 `tests/checks.mjs`: normal-mode check: the banner shows the date and new address, the game is not paused, it stays hidden after dismiss + reload, no sideways scroll on iPhone 13. Test mode: banner hidden. Expected to fail. (AC19)
- [x] T003 `index.html`: new banner markup + CSS near the header, and a **Launch notice** script block after the `TP_TEST` flag, with `LAUNCH_DATE`, `NEW_URL` and `tp-notice-seen`. Not modal; no key handling. (AC19)
- [x] T004 `CHANGELOG.md` entry under "Unreleased" (gets its date when the banner goes live). README note deferred until the date and address are known (T001). (AC19)
- [ ] T005 `npm run check` passes on the feature branch. **[Owner decides]** whether and when the banner goes live. Nothing reaches `main` without the owner's go-ahead.

## Phase 1: Setup
- [x] T010 **[Owner]** Buy the domain (Cloudflare Registrar) so it is managed in Cloudflare. Done 2026-12-04: `tp-simulator.app`, registered at Cloudflare, Cloudflare nameservers.
- [x] T011 **[Owner]** (Done 2026-12-04: tp-simulator.app verified, API key kept by the owner. Free-plan email limits still to note.) Create a Resend account; add the domain and its DNS records (SPF, DKIM); create an API key. Check the free plan's daily email limit and note it in `plan.md`.
- [x] T012 **[Owner]** (Progress 2026-12-04: wrangler logged in; D1 `tp-trainer` (production) and `tp-trainer-preview` (preview deployments) created in APAC with the schema; ids in `wrangler.toml`. Branch pushed; Pages project `tp-trainer` created and deployed with wrangler (no Git connection): preview https://feat-001-subscription-access.tp-trainer.pages.dev. Preview secrets set in the dashboard, `MAIL_FROM` in `wrangler.toml` [vars]; 2026-12-05 test send through Resend OK.) Create the Cloudflare Pages project connected to the GitHub repo (production branch `main`, no custom domain yet). Build command `npm run build:site`, output folder `dist`. Create the D1 database (`npx wrangler d1 create tp-trainer`), put its id in `wrangler.toml`, apply `schema.sql` with `--remote`. Set `SESSION_SECRET`, `ADMIN_KEY`, `RESEND_API_KEY` (secrets) and `MAIL_FROM` (e.g. `noreply@<domain>`) for Preview. Check the D1 and Workers free limits and note them in `plan.md`.
- [x] T012a **[Owner]** (2026-12-05: S$9.90 / S$19.90 / S$39.90, with "Most popular" and "Best value" badges and the weekly price.) Set the real plan prices (and names/days if different) in `functions/lib/plans.js`; they show as `S$X` now.
- [x] T013a Branch `feat/001-subscription-access` created from `main` (2026-12-04).
- [x] T013 `package.json`: add `wrangler` (dev), scripts `check:server` and `build:site`. `.gitignore`: `.wrangler/`, `dist/`.
- [x] T014 `schema.sql` with tables `trials`, `codes`, `tokens`, `token_devices`, `rate_limits`. `wrangler.toml`: D1 binding `DB`, dev vars `DEV_MODE=1`.
- [x] T015 `scripts/build-site.mjs`: copies only `index.html`, `start.html`, `confirm.html`, `privacy.html`, `admin.html`, `404.html`, `_routes.json`, `screenshots/` into `dist/` (no `test/`, `tracking-test/`, `Docs/`, `tests/`). Cloudflare build command `npm run build:site`, output `dist`. (AC14)
- [x] T016 `tests/server.mjs` harness: runs `build:site`, applies `schema.sql` to a fresh local D1, starts `wrangler pages dev dist`, gives helpers for a cookie jar per "device", custom IP header, `NOW_OFFSET`, reading `/api/dev/lastmail`. One smoke check that the server answers.

## Phase 1: Gate
- [x] T020 `tests/server.mjs`: `/` with no cookies redirects to `/start`. `/index.html`, `/anything-unknown`, `/test/`, `/tracking-test/` never return the game. Expected to fail. (AC1, AC14)
- [x] T021 [P] `functions/lib/cookies.js` (sign/verify with `SESSION_SECRET`, set/clear with Secure, HttpOnly, SameSite), `functions/lib/time.js` (`now()` with `NOW_OFFSET` only when `DEV_MODE`).
- [x] T022 `functions/_middleware.js`: public paths, `tp_dev` cookie, session check against D1, redirect to `/start?r=…`. `_routes.json` (include `/*`, exclude `/screenshots/*`, `/favicon*`). `404.html`. A placeholder `start.html`. (AC1, AC7, AC14)

## Phase 1: Email sign-up
- [x] T023 `tests/server.mjs`, all expected to fail (AC1a, AC1a2, AC1b, AC4, AC4a, AC4b):
  - sign-up then a 6-digit code in dev mail; verify sets a trial session; `/api/me` says 10 left;
  - `GET /confirm` changes nothing, and its Continue `POST` signs in;
  - a used code, a code after +31 min and a code after 5 wrong tries are all refused;
  - the same email confirmed from a new device, another IP and +7 days keeps its count;
  - Gmail dots and `+tag` variations share one row; a throwaway domain is refused;
  - a 4th email to one address within an hour is refused.
- [x] T024 [P] `functions/lib/email.js` (normalise, `emailKey` hash) and `functions/lib/disposable.js` (throwaway domains list). (AC4a)
- [x] T025 [P] `functions/lib/ratelimit.js` on the `rate_limits` table. (AC4b)
- [x] T026 `functions/lib/mail.js`: Resend sender, phone-friendly email with the code and the backup link; in `DEV_MODE` stores it instead of sending. `functions/api/dev/lastmail.js` refuses without `DEV_MODE`. (AC1a, AC17)
- [x] T027 `functions/api/signup.js`: normalise, throwaway check, rate limits, create the code + link secret (hashed, 30 min), send. (AC1a, AC4a, AC4b)
- [x] T028 `functions/api/verify.js` (code or link secret, single use, 5-try limit, create/find the trial row, set the trial session) and `confirm.html` (Continue button only). (AC1a, AC1a2, AC1b, AC4)
- [x] T029 `start.html`: "Try 10 free drives" email step, then the code step with Resend / Change email / spam hint, and the privacy line. `privacy.html`. Both sized for phones. (AC1, AC1a, AC1b, AC4c, AC17)

## Phase 1: Drives
- [x] T030 `tests/server.mjs`, all expected to fail (AC2, AC3, AC7, AC9):
  - `/api/drive` lowers `left` by 1;
  - 12 parallel drives on a fresh trial give exactly 10 ok;
  - the 11th drive is refused `trial-over`, and `/` then redirects to `/start?r=trial`;
  - the same cookies serve `/` again later;
  - `/api/me` returns trial/left.
- [x] T031 `functions/api/drive.js` (atomic trial update; `busy` on a database error for trials; `ok` on a database error for paid), `functions/api/me.js`, `functions/api/logout.js`. (AC2, AC3, AC9, AC12, AC13)
- [x] T032 Redirect reasons shown on `start.html` (welcome, trial over, expired, revoked, device limit). (AC3, AC10, AC11)

## Phase 1: Tokens and admin
- [x] T033 `tests/server.mjs`, all expected to fail (AC5, AC8, AC10, AC11, AC12, AC15, AC16):
  - **sign-in:** a valid code gives 20 ok paid drives; a wrong code gets 401 and no cookie; past `issued_at + days` the token is refused and `/` redirects;
  - **devices:** a 3rd device is refused; 3 parallel new devices give exactly 2 sign-ins;
  - **revoke:** applies at once;
  - **admin:** issue returns a code, expiry and link; no admin session gets 401; a cross-site `Origin` is refused; reset devices and reset trial work;
  - **`?test=1`:** refused for a trial session.
- [x] T034 [P] `functions/lib/plans.js` (owner's plan list: name, days, price text) and `functions/api/plans.js`. (AC3, AC15)
- [x] T035 `functions/api/login.js`: token check, expiry, revoke, atomic 2-device binding, failed-attempt rate limit, paid session. (AC5, AC8, AC10, AC11)
- [x] T036 `functions/api/admin/*.js`: admin sign-in (`ADMIN_KEY`, Strict cookie, `Origin` check), issue, list, revoke, reset devices, extend, reset trial. (AC12, AC15, AC16)
- [x] T037 `admin.html`: phone-friendly forms for the above; issuing shows the code, expiry date and a copyable `/start?t=` link. (AC15, AC16)
- [x] T038 `start.html` "I have a token" part with `?t=` pre-fill, plans list from `/api/plans`. `_middleware.js` rule: `?test=1` only for paid or admin sessions. (AC5, AC6, AC8, AC18)

## Phase 1: The game (`index.html`)
- [x] T040 `tests/checks.mjs`, all expected to fail (AC2, AC3, AC4c, AC6, AC9, AC17, AC18):
  - **drive counting:** the stub `tpAccess._calls` records one drive per Restart, Backspace retry, course jump and first start; a map/gearbox switch with `dist = 0` records none, and after driving records one;
  - **refusal:** a refusal shows `#lock` and pauses the game;
  - **status line:** shows drives left or the expiry date;
  - **test mode:** no `/api` requests;
  - **phone:** `#lock` and `start.html` have no sideways scroll;
  - **sign-in page:** `start.html?t=…` pre-fills the token; `start.html` has the privacy line and a working `privacy.html` link (AC4c);
  - **replaced check:** "name box stays closed in test mode" becomes "lock stays closed in test mode".
- [x] T041 `index.html` · Name gate script block: replace with the **Access** script, placed before the game engine. It provides `window.tpAccess` (`drive`, `state`, `label`; a stub in test mode or on `file://`), and the status line replaces `#playerLine`. Remove the `#gate` markup and CSS. (AC1, AC9, AC18)
- [x] T042 `index.html`: `#lock` overlay markup + CSS (reasons, plans, TikTok link, "I have a token", Retry for busy). Game engine / Loop: `tutOpen()` uses `#lock` instead of `#gate`. Key events are stopped inside it. (AC3, AC10, AC12, AC17)
- [x] T043 `index.html` · Game engine / State: `tpAccess.drive()` in `userRestart`, `retryCheckpoint`, `jumpTo` and the first start; a refusal opens `#lock` and pauses. (AC2, AC3)
- [x] T044 `index.html` · Game engine / Input: the map and gearbox change handlers call `tpAccess.drive()` only if `S.car.dist > 0.5`. (AC2)
- [x] T045 [P] `index.html` · Feedback popup and Session tracker: use `tpAccess.label()` in place of `tp-player`. (AC18)
- [x] T046 `npm run check` and `npm run check:server` both pass.

## Phase 1: CI and preview test
- [x] T050 `.github/workflows/checks.yml`: also run `npm run check:server`.
- [x] T051 **[Owner]** (Progress 2026-12-05: free trial works on phone and Windows; /admin sign-in OK. Device limit confirmed on the preview by a 3-session test (2 signed in, 3rd refused). 2026-12-05 owner: code email lands in the Gmail inbox (not spam); token refused on a 3rd device (private window).) Push the branch. On the Cloudflare preview URL, issue a test token in `/admin`, then test on a real phone (AC1a, AC17):
  - sign up and type the code from inside TikTok's in-app browser (open the preview link from a TikTok DM);
  - receive the email in Gmail and in Outlook, and check spam;
  - use the 10 drives; see the lock;
  - sign in with the token on 2 devices; a 3rd device is refused.

## Phase 1: Fewer wasted emails (added 2026-12-06)
The free email plan sends 100 emails a day (see `Docs/running-costs.md`). These stop emails that would be wasted, so the free plan lasts longer. One email per new person stays the minimum.
- [x] T052 `functions/api/signup.js`: a resend waits 60 s while the last code is unused (`cooldown` with `retryIn`); at most 3 emails per address a day (was 3 an hour); at most 20 per network a day, on top of 5 an hour. `functions/lib/email.js` `domainTakesMail`: no email to a domain that doesn't exist or has a null MX (DNS over HTTPS, 2 s timeout, any DNS trouble lets the email go; skipped in `DEV_MODE`). (AC4b)
- [x] T053 `start.html`: "Did you mean …@gmail.com?" for misspelt popular providers, shown once before sending; the resend link counts down 60 s; messages for `cooldown` and `no-domain`. (AC4b)
- [x] T054 Checks: `tests/server.mjs` (cooldown, 3 a day per address, 20 a day per network, resend countdown in the browser test); `tests/checks.mjs` (typo hint, nothing sent for a misspelt provider). Both suites pass. `domainTakesMail` checked against real DNS (gmail.con, example.com and a made-up domain refused; gmail.com, yahoo.com.sg, ntu.edu.sg allowed).
- [x] T056 (added 2026-12-08, owner's request) `SHOW_PLANS` variable in `wrangler.toml` (`"1"` show, `"0"` hide; both production and preview): `/api/plans` returns `showPlans` and, when hidden, a how-to-buy line without prices. `start.html` hides the plan list and titles the card "Keep practising"; the game's lock screen hides the plan list. The TikTok link, the token sign-in and `/admin`'s plan list are unaffected. Server check for the default; the hidden state was checked on a local server with `SHOW_PLANS=0`.
- [x] T055 **[Owner]** (Done 2026-12-08 on tp-simulator.app: all 3 steps work.) On the preview: a misspelt address shows the hint; "Send a new code" waits a minute; an address at a made-up domain is refused without an email.

## Phase 1: What's new page (added 2026-12-09, owner's request)
- [x] T057 Public "What's new" page `/updates`: `scripts/changelog-page.mjs` turns the dated sections of `CHANGELOG.md` into release cards (Version N, date, newest first, latest open); `build-site.mjs` writes `dist/updates.html` at every deploy. `## Unreleased …` sections stay hidden until dated. Linked from the sign-in page. In the game, the status line's "What's new" opens a popup (`#news`, `window.tpNews`) that loads `/updates` and shows its release cards; it pauses the game via `tutOpen()` and keeps keys from the car. Checks: server (public, dated releases only, newest first) and browser (popup cards, pause, keys, Esc, iPhone 13).
- [ ] T058 **[Owner]** At the switch (T102), date the "Unreleased (at the move to tp-simulator.app)" section in `CHANGELOG.md` with the launch date, so it shows as the next version.

## Docs and release
- [x] T090 `CHANGELOG.md` dated entry for the switch, in plain language (10 free drives with email sign-up, plans, new address).
- [x] T091 `README.md`: new URL, "free, no install" replaced, how the trial and plans work. `CLAUDE.md`: hosting on Cloudflare, `functions/`, D1, secrets, `/admin`, `npm run check:server`, the "no backend" rule updated, the Phase 1 branching rule.
- [ ] T092 Delete `.github/workflows/deploy.yml`; remove the GitHub Pages notes from `CLAUDE.md`.

## Phase 2: Switch (owner confirms each step before it happens)
- [ ] T100 `index.html`: remove the launch notice banner and script (and its check). (AC19)
- [ ] T101 **[Owner]** Cloudflare production: set the secrets, apply `schema.sql` to the production D1, attach the domain. Progress 2026-12-06: production secrets set (`SESSION_SECRET` random, `ADMIN_KEY` and `RESEND_API_KEY` new, separate from preview); schema applied; production branch is `main`; feature 001 build deployed to production and `tp-simulator.app` attached for a soft test; owner tested sign-up, `/admin` and a token. **When the owner confirms the launch date:** delete the owner's test rows from the production D1 (1 trial, its code, token `TP-X67T-QH5Y`, rate limits), and re-test the token in a fresh private window (it recorded 0 devices, so the first test likely used the trial session).
- [ ] T102 **[Owner confirms]** Merge `feat/001-subscription-access` into `main`; check that the production domain serves `/start`, sign-up works, and `/` is locked.
- [ ] T103 **[Owner confirms]** Rename the GitHub repo to `TP-simulator-app` and make it private. Decided 2026-12-05: the repo moves to a GitHub organisation (`thinking-cookie` is a personal account, so collaborators cannot be admins). Before the switch: `thinking-cookie` creates a free org and invites the developer as an org Owner. On switch day: transfer the repo into the org, rename it, make it private, then `git remote set-url origin` to the new address. Update 2026-12-05: the owner chose to mirror instead of transferring for now: all branches and tags pushed to the private repo `tp-simulator-app/tp-simulator` (git remote `private`); the public repo stays live until the private deployment is stable; every push goes to both remotes.
- [ ] T104 **[Owner confirms]** Create a new public repo `TP-simulator` with only a redirect `index.html` (`noindex`) to the domain; enable GitHub Pages; check that the old URL redirects. (AC20)
- [ ] T105 **[Owner]** Update the TikTok bio and pinned links to the new domain.
- [ ] T199 Final: `npm run check` and `npm run check:server` pass; play-test on desktop and phone; tick the acceptance criteria in `spec.md` and set its Status to Approved.
