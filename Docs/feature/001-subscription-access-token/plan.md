# Plan: Subscription access with expiring tokens

- **Spec:** [spec.md](spec.md)
- **Status:** Reviewed
- **Updated:** 2026-12-04

## Phases
0. **Launch notice (AC19):** a small change to today's GitHub Pages site. Ships first, 1–2 weeks before the switch.
1. **Build:** server, sign-up, lock and admin on a branch, tested on a Cloudflare preview URL on the owner's domain.
2. **Switch (AC20):** production goes live on the owner's domain; repo renamed and made private; public redirect repo created; notice removed.

## Approach

**Hosting.** Move the site from GitHub Pages to **Cloudflare Pages** (free tier), connected to the GitHub repo. Cloudflare deploys `main` to production and every branch/PR to its own preview URL, which replaces `deploy.yml`. Access is enforced by **Pages Functions** (server-side JavaScript in `functions/`). Data is stored in **Cloudflare D1** (a small SQLite database, free tier). Server time decides all expiry (AC13).

*Two databases (2026-12-04):* `tp-trainer` for production and `tp-trainer-preview` for preview deployments (`[env.preview]` in `wrangler.toml`), so phone testing on preview URLs never mixes with real learners' data.

*Why D1, not KV:* KV allows only 1 write per second per key and is eventually consistent.
- Fast restarts would lose counts, and two tabs could both spend the same drive.
- Two devices signing in at once could both get a token's last slot.
- A revoke could take about a minute to apply.

D1 runs `UPDATE … SET used = used + 1 WHERE used < 10` as one atomic step, and its free write allowance is far higher. The free limits must be checked at setup time.

**Email.** Confirmation emails are sent through **Resend** (free plan; about 100 emails/day at planning time, check at setup) from `noreply@<owner's domain>`. **Prerequisite:** the owner buys a domain, e.g. through Cloudflare Registrar (about US$10/year for `.com`), and adds Resend's DNS records (SPF, DKIM). The same domain becomes the site's address.

**The game stays one file.** `index.html` keeps its no-build, no-framework shape. The server code lives beside it in `functions/`, and only runs on Cloudflare. Opening `index.html` from disk (as the checks do) still works with no server.

**What gets published.**
- **Kept off the site:** `test/` and `tracking-test/`, the old copies of the game. They have no drive counter, so trial users could play them forever.
- **Added:** a `404.html` page. Without one, Cloudflare Pages serves `index.html` for any unknown address, which would skip the gate.
- **Gate on every request** except static images: `_routes.json` includes `/*` and excludes `/screenshots/*` and `/favicon*`. The game's sounds are already inside `index.html`.

**Gate before the game is sent (AC1, AC5, AC7, AC10, AC14).** `functions/_middleware.js`:
- **Public paths:** `/start` (sign-up and sign-in), `/confirm` (backup-link landing page), `/privacy`, `/api/*`, `/admin`, `/404`.
- **The game (`/`, `/index.html`):** served only with a valid **session cookie**, either:
  - **trial**, with the email's drives left > 0, or
  - **paid**, with the token valid in D1.
- **Everyone else** is redirected to `/start`, which says why: welcome, trial over, expired, revoked or device limit.

**Identity and cookies.** All cookies are set by the server with `Secure; HttpOnly`.
| Cookie | Holds | SameSite | Lifetime |
|---|---|---|---|
| `tp_dev` | Random device ID (only for the 2-device token limit) | Lax | 2 years |
| `tp_sess` | Signed with `SESSION_SECRET`: `{kind:'trial', emailKey}` or `{kind:'paid', tokenCode, devId}` | Lax | Trial: 1 year. Paid: until the token's expiry |
| `tp_admin` | Signed admin session | Strict | 30 days |

The middleware checks the signature, then reads the record from D1 on every page load, so used-up trials, expiry and revocation apply at once (AC12). Admin `POST`s also check the `Origin` header.

**Free trial by email (AC1–AC4c).**
- **Sign up.** On `/start` the visitor enters an email. `POST /api/signup`:
  - normalises it: lower case; for `gmail.com`/`googlemail.com`, removes dots and the `+tag` (AC4a);
  - refuses addresses on a bundled list of throwaway email domains in `functions/disposable.js` (AC4a);
  - applies rate limits: 3 emails per address per hour, 5 per visitor (IP) per hour (AC4b);
  - creates a **6-digit code** and a **link secret**, stored hashed in D1, valid for 30 minutes;
  - emails both: "Your code is 123456", plus a backup link `https://<domain>/confirm?l=<secret>`.

  The page then shows a code box, with **Resend email**, **Change email**, and "Check spam if it's not there in a minute" (AC1a, AC1b).
- **Confirm with the code (main path, AC1a).** `POST /api/verify {email, code}` on the same page signs in **this** browser. That's the one the visitor is actually using, including TikTok's in-app browser. 5 wrong tries cancel the code (AC1b).
- **Confirm with the link (backup, AC1a2).** `GET /confirm?l=…` changes nothing; it only shows a "Continue to the game" button. The button `POST`s to `/api/verify`. Email security scanners only follow links, so they can't use up the code.
- **On success:** mark the code used, create the trial row if it is new, set a trial `tp_sess`, redirect to `/`. An expired, used or cancelled code shows "Send a new code" (AC1b).
- **Trial row** (`trials`: `email_key` = SHA-256 of the normalised email, `email`, `used`, `created_at`). There is one row per email, found again from any device, so the count is never reset by clearing data, private windows, another network or time (AC4).

**Each drive asks the server.** The game calls `POST /api/drive` at each new drive. The server answers:
- **Trial:** one atomic `UPDATE trials SET used = used + 1 WHERE email_key = ? AND used < 10 RETURNING used`.
  - Row updated: `{ok, mode:'trial', left}`.
  - No row updated: `{ok:false, reason:'trial-over'}`.
  - The database fails: `{ok:false, reason:'busy'}`. The server never lets a trial drive through uncounted.
- **Paid:** re-checks the token: `{ok, mode:'paid', expires}` or `{ok:false, reason:'expired'|'revoked'}`. If the database fails, it answers `ok` (the signed cookie is enough), so paying learners are never blocked by an outage.
- **Browser side:** the drive starts at once without waiting for the answer. If the answer is "no", the lock overlay appears and the game pauses. Only a real network failure (no answer at all) lets the drive continue, so a learner with a bad connection isn't locked out.

**What counts as a drive (AC2).** `tpAccess.drive()` is called at the drive entry points, not inside `restart()`:
- first start after the page loads;
- `userRestart()` (Enter, the Restart button, "Whole circuit from START");
- `retryCheckpoint()` (Backspace);
- `jumpTo()` (checkpoint menu and checklist "practise" buttons).

**Map and gearbox switch** handlers call it only if the car has moved in the current run (`S.car.dist > 0.5`). Switching before driving is free; switching after driving counts, so toggling can't give unlimited free runs.

**Tokens** (`tokens`: `code` PK, `id`, `plan`, `days`, `issued_at`, `expires_at`, `revoked`, `note`; `token_devices`: `code`, `dev_id`, primary key on both).
- Code format `TP-XXXX-XXXX` (Crockford base32, about 40 bits), easy to type on a phone.
- **Days count from issue:** `expires_at = issued_at + days`, shown to the owner when issuing (AC15).
- **Device limit:** binding a device is one statement that inserts only while the token has fewer than 2 devices. A 3rd device is refused (AC11); the owner can reset devices (AC16).
- `note` is the owner's label (e.g. the buyer's name). It is never sent to the browser.

**Token sign-in (AC5, AC6, AC8, AC10, AC11).**
- The "I have a token" part of `/start` posts to `POST /api/login`, which checks the code, binds the device, sets a paid `tp_sess`, and redirects to `/`.
- `/start?t=TP-XXXX-XXXX` opens the token part with the code pre-filled (AC6). The owner sends that link.
- Wrong code, expired, revoked and device-limit each have their own message.
- Rate limit: 10 failed attempts per IP per 10 minutes, to stop code guessing.

**Pages.** `start.html`, `confirm.html`, `privacy.html` and `404.html` are standalone and sized for phones.
- **`/start`:** "Try 10 free drives" (email box, then code box; one line on what the email is used for and a link to `/privacy`, AC4c); "I have a token" (token box); the plans and how to buy; a message area for the redirect reason.
- **`/privacy`:** what is stored (email, drives used, sign-up date), what it's for (the free trial and access messages only, no marketing), how long it is kept, and how to ask for deletion.

**In-game lock overlay (AC3, AC10, AC12).** A new modal `#lock` replaces the name gate `#gate`.
- **Reasons shown:** "Your 10 free drives are used", "Your access ended on 12 Jan", "This token was turned off", or "Server busy, try again in a moment" (with a Retry button).
- **Also shows:** the plans, how to buy ("Message us on TikTok" plus the price list), and an "I have a token" button to `/start?tab=token`.
- **Behaviour:** pauses the game and stops key events reaching the car (added to `tutOpen()`).

**Status line (AC2, AC9).** The sidebar line that said "Playing as …" becomes "Free trial · 7 drives left · Sign out" or "Access until 12 Jan 2027 · Sign out". It is filled from `GET /api/me` at load and updated by each `/api/drive` answer.

**Owner page `/admin` (AC15, AC16).** A single page, usable on a phone, protected by `ADMIN_KEY` (entered once, then the `tp_admin` cookie). It can:
- **Issue:** choose a plan (days) and a note, get the code, its expiry date, and the ready-to-send login link.
- **List** tokens with status, expiry and device count.
- **Revoke** a token, **reset devices**, **extend** a token.
- **Reset trial:** enter an email to give it 10 free drives again.

The plans (name, days, price text) are one list in `functions/plans.js`, used by `/admin`, `/start` and the lock overlay (served via `/api/plans`).

**Replacing the name gate.** Remove the name gate script and `#gate`. The feedback popup and session tracker send an account label in place of `tp-player`: `trial-<first 6 of emailKey>` or `paid-<token id>`. The email and the token code are never sent to the Google Form.

**Launch notice (Phase 0, AC19).** On today's GitHub Pages site, a slim dismissible banner (not a modal, never pauses):
- **Wording:** "From <date>, TP Circuit Trainer moves to <new address>: 10 free drives with an email sign-up, then a plan."
- **Settings:** `LAUNCH_DATE` and `NEW_URL` are constants at the top of the banner script.
- **Behaviour:** dismissal is stored in `localStorage` `tp-notice-seen`; hidden in test mode.

**Switch (Phase 2, AC20).**
1. Rename the current repo to `TP-simulator-app` and make it **private**. Git history stays with it and is no longer public.
2. Create a new **public** repo named `TP-simulator` containing only a redirect `index.html` (plus `noindex`) to the new domain. That keeps `thinking-cookie.github.io/TP-simulator/` and existing TikTok links working.
3. Cloudflare Pages production serves on the owner's domain. The owner confirms each of these steps before it happens.

## Changes
| Area (script block / section) | Change |
|---|---|
| `index.html` · new Launch notice script + banner (Phase 0) | Banner, `LAUNCH_DATE`, `NEW_URL`, `tp-notice-seen`. Removed in Phase 2. |
| `index.html` · Name gate (script block 2, `#gate`, `#playerLine`) | Removed. Replaced by an **Access** script placed **before the game engine**: status line, `#lock` overlay, `window.tpAccess` with `drive()`, `state()`, `label()`. A stub in test mode and on `file://`. |
| `index.html` · Game engine / State (`userRestart`, `retryCheckpoint`, `jumpTo`, first start) | Call `tpAccess.drive()`; on refusal show `#lock` and pause. |
| `index.html` · Game engine / Input (map and gearbox change handlers) | Call `tpAccess.drive()` only if `S.car.dist > 0.5`. |
| `index.html` · Game engine / Loop (`tutOpen`) | Treat `#lock` as a modal in place of `#gate`. |
| `index.html` · Feedback popup and Session tracker | Use `tpAccess.label()` in place of `tp-player`. |
| New `start.html`, `confirm.html`, `privacy.html`, `404.html` | Sign-up / sign-in, backup-link landing, privacy notice, not-found page. |
| New `admin.html` | Owner page (public shell; every action needs the admin session). |
| New `functions/_middleware.js` | Gate, device cookie, session check, redirects, `?test=1` rule. |
| New `functions/api/signup.js`, `verify.js`, `login.js`, `drive.js`, `me.js`, `logout.js`, `plans.js` | Email sign-up, code/link confirmation, token sign-in, drive check, status, sign out, plan list. |
| New `functions/api/admin/*.js` | Admin sign-in, issue, list, revoke, reset devices, extend, reset trial. |
| New `functions/lib/*.js` | Cookie signing, D1 helpers, code generator, email normalising, rate limits, Resend sender and email template, throwaway domains, plans. |
| New `schema.sql` | D1 tables: `trials`, `codes`, `tokens`, `token_devices`, `rate_limits`. |
| New `_routes.json`, `wrangler.toml` | Routes as above; D1 binding `DB` and dev settings for `npx wrangler pages dev`. |
| `.github/workflows/deploy.yml` | Deleted (Cloudflare deploys). `test/`, `tracking-test/`, `Docs/`, `tests/` excluded via Cloudflare's build output (a small copy step in the Pages build command). |
| `.github/workflows/checks.yml` | Also runs `npm run check:server` (wrangler with a local D1). |
| `tests/checks.mjs` | New browser checks (below); the name-gate check becomes a lock-overlay check. New `tests/server.mjs`. |
| `package.json` | Add `wrangler` (dev only) and `npm run check:server`. |
| `README.md`, `CLAUDE.md`, `CHANGELOG.md` | New URL; "10 free drives with email sign-up, then a plan" in place of "free"; hosting, secrets, D1, `/admin`; dated player-facing entries for Phase 0 and Phase 2. |

## State, settings and test hooks
- **New fields on `S`:** none. Access state lives in `window.tpAccess`. The map/gearbox rule reads the existing `S.car.dist`.
- **New `localStorage` keys:** `tp-notice-seen` (Phase 0 only). `tp-player` is no longer used; it is left alone and never read.
- **New cookies:** `tp_dev`, `tp_sess`, `tp_admin` (table above).
- **Secrets (Cloudflare settings only, never in the repo):** `SESSION_SECRET`, `ADMIN_KEY`, `RESEND_API_KEY`; plus the plain setting `MAIL_FROM` (sender address on the owner's domain).
- **`window.__tp` hooks:** none added. In test mode (`?test=1`) and on `file://`, `tpAccess` is a stub that always allows drives, records the calls for checks (`tpAccess._calls`, test mode only) and sends nothing. So the checks need no server, no email and no token, and use no trial (AC18).
- **Production `?test=1`:** the middleware serves `?test=1` only to paid sessions or the admin session; trial sessions are redirected without it. Otherwise a trial user could add `?test=1` to get unlimited drives.
- **Local server checks:** with `DEV_MODE=1` (set only in `wrangler.toml`'s dev settings, never in production), emails are not sent; the last code and link are readable at `/api/dev/lastmail`, and `NOW_OFFSET` moves server time. Both are refused when `DEV_MODE` is not set.

## Checks
Browser checks (`tests/checks.mjs`, against the file, no server) cover the game side. Server checks (`tests/server.mjs`) start `wrangler pages dev` with a local D1 and `DEV_MODE=1`, and test the access rules over HTTP.

| AC | Check |
|---|---|
| AC1 | server: `/` with no cookies redirects to `/start`; `/start` shows the email box and the token box |
| AC1a | server: `/api/signup` → dev mail holds a 6-digit code; `/api/verify` with it sets `tp_sess`; `/` serves the game; `/api/me` says trial, 10 left |
| AC1a2 | server: `GET /confirm?l=…` sets no cookie and leaves the code unused; the Continue `POST` signs in |
| AC1b | server: code used twice → refused; `NOW_OFFSET` +31 min → refused; 5 wrong codes → the right one is refused too |
| AC2 | browser: stub records one `drive()` per Restart, Backspace retry, jump, first start; map/gearbox switch with `dist = 0` records none, after driving records one. Server: `/api/drive` lowers `left` by 1 |
| AC2 (race) | server: 12 parallel `/api/drive` calls on a fresh trial → exactly 10 ok, 2 `trial-over` |
| AC3 | server: 11th `/api/drive` refused `trial-over`; `/` redirects to `/start?r=trial`. Browser: a refusal shows `#lock` with plans and a token button, and pauses the game |
| AC4 | server: after 10 drives, verify the same email from a fresh cookie jar, another IP header and `NOW_OFFSET` +7 days → still 0 left; with 4 used, a second device sees 6 left |
| AC4a | server: `A.B+x@Gmail.com` and `ab@gmail.com` share one row; a throwaway domain is refused |
| AC4b | server: 4th email for one address within an hour is refused "wait" |
| AC4c | browser: `/start` has the privacy line and a working `/privacy` link |
| AC5 | server: valid code at `/api/login` sets `tp_sess`; `/` serves the game; 20 `/api/drive` calls all ok with `mode:'paid'` |
| AC6 | browser: `/start?t=TP-ABCD-EFGH` opens the token part pre-filled |
| AC7 | server: a new request with the same cookies serves `/` without asking again (trial and paid) |
| AC8 | server: wrong code gets 401 and the "not recognised" reason; no cookie set |
| AC9 | browser: status line shows "drives left" or the expiry date from a stubbed `me` answer |
| AC10 | server: with `NOW_OFFSET` past `issued_at + days`, `/` redirects to `/start?r=expired` and sign-in is refused |
| AC11 | server: same code on a 3rd `tp_dev` refused; 3 parallel sign-ins from new devices → exactly 2 succeed |
| AC12 | server: revoke via admin API, then `/` redirects at once and `/api/drive` refuses `revoked` |
| AC13 | covered by AC1b/AC10 (server time only); browser: no expiry logic reads `Date` in the client |
| AC14 | server: `/`, `/index.html`, `/anything-unknown`, `/test/`, `/tracking-test/` with no cookies or a used-up trial never return the game (redirect or 404). Manual: repo is private |
| AC15 | server: admin issue returns a code, expiry = issue + days, and a `/start?t=` link; no admin session gets 401; a cross-site `Origin` is refused |
| AC16 | server: reset devices lets a 3rd device sign in; reset trial by email gives 10 drives again |
| AC17 | browser (iPhone 13): `/start` (email, code and token steps), `/confirm` and `#lock` have no sideways scroll; buttons reachable. Manual: the email on a phone |
| AC18 | existing checks pass unchanged; the "sends nothing to the Form" check still passes; no request to `/api/*` in test mode |
| AC19 | browser (normal mode, Phase 0): banner shows the date and address, does not pause the game, stays hidden after dismiss + reload; phone has no sideways scroll |
| AC20 | manual after the switch: the old URL redirects to the new domain |

## Project rules gate
- [ ] Still one file, no build step, no framework, no backend. **Not ticked:** the game stays one file with no build or framework, but the feature needs a backend (Pages Functions, D1 and an email service) and five extra pages. This is the "real lock" choice in the spec. CLAUDE.md is updated to say so.
- [x] Collision mask stays the single source of truth for kerbs. Untouched.
- [x] All scoring goes through `addDemerit`; penalties-off and practice mode handled. Scoring is untouched.
- [x] Simulation and rendering kept separate. The drive calls are in input/restart entry points, not in `simStep` or `render`.
- [x] `window.__tp` hooks still work, and are absent without `?test=1`. No hooks added; the stub's call log exists only in test mode.
- [x] Test mode sends nothing to the Google Form. It also sends nothing to `/api` and no emails.
- [x] Modal popups pause the game and block keys reaching the car. `#lock` joins `tutOpen()`; the launch banner is not modal and doesn't take keys.
- [x] Works on phones. Start, confirm, privacy, lock, banner and admin are sized for an iPhone 13 and checked.
- [x] Scoring changes also update README tables, controls popup / Fault rules card. No scoring change; the README "free" wording and URL are updated.
- [x] Dated, plain-language `CHANGELOG.md` entries (Phase 0 and Phase 2).

## Risks and alternatives

**Decisions settled:**
- **2026-12-03:** email sign-up only (no device fingerprint); free tier first.
- **2026-12-04 review:**
  - confirming the email with a 6-digit code, with a backup link behind a button;
  - D1 instead of KV;
  - `404.html` plus gating every path;
  - old copies of the game not published;
  - plan days counted from issue;
  - map/gearbox switch free only before driving;
  - launch notice first.

**Email risks:**
- **Fewer people try it:** the sign-up step loses some TikTok visitors. The page is kept short; the code arrives within seconds and is typed on the same screen.
- **Emails in spam:** the owner's own domain with SPF/DKIM keeps most out. The code screen says to check spam.
- **Second emails:** someone with another real email gets another trial. Accepted. Throwaway services are blocked; the list needs occasional updates.
- **PDPA:** stored emails are personal data. There's a privacy notice, they're used only for the trial and access messages, and they're deleted on request. Marketing emails would need separate consent (out of scope).
- **Email sending limit:** about 100/day on Resend's free plan (check at setup). Past that, sign-ups show "try again later" until the next day.

**Other risks:**
- **Cookies cleared on a paid device** gives it a new device ID, using a second slot. The owner uses Reset devices; the lock message says to get in touch.
- **Bad connections:** with no answer from the server, a drive continues uncounted until the next page load. Accepted, to protect paying learners on poor connections. Server-side errors never let trial drives through.
- **Technical bypass:** someone who edits the page or blocks `/api` in developer tools can avoid the count during a session, or save a copy. Accepted (AC14).
- **The move itself:** new URL with the old one redirecting; PR previews move to Cloudflare (preview link comments come from Cloudflare's GitHub app); `checks.yml` uses private-repo Actions minutes (2,000/month free, far more than needed). The repo rename and the public redirect repo are one-off steps the owner confirms.
- **Cost: free tier first (owner decision, 2026-12-03).** Cloudflare Pages/Workers free plan, D1 free plan and Resend free plan; the only cost is the domain.
  - **Limits to check at setup:** Workers/Pages Functions 100,000 requests/day; D1 daily rows read/written; Resend emails/day.
  - **Usage:** a full trial is about 15 row writes (sign-up, code, rate limits, 10 drives); paid drives only read. At planning time the D1 free tier was believed to allow tens of thousands of row writes a day, enough for thousands of trial users. Email (about 100/day) is the first limit likely to be hit.
  - **If a limit is hit:** new sign-ups or trial drives show "busy / try again later" until the daily reset (08:00 SGT); paying learners are unaffected. The owner watches usage in the Cloudflare and Resend dashboards.
  - **Growth path, in order:**
    1. Optimise (fewer writes per drive; rate limits via Cloudflare's rate-limiting feature).
    2. Upgrade: Workers Paid (US$5/month) and/or Resend's paid plan.

**Alternatives considered:**
- *Light gate on GitHub Pages:* rejected in the spec (the code is public).
- *Netlify instead of Cloudflare:* similar, but its functions free tier is smaller and it has no built-in database.
- *KV for counts:* rejected in review (1 write/s per key, eventual consistency, race conditions).
- *Device fingerprint instead of email:* look-alike phones get wrongly blocked and another browser gives another trial. Rejected by the owner.
- *Link-only email confirmation:* breaks for TikTok's in-app browser, other devices and email scanners. Replaced by the 6-digit code.
- *Using the IP address:* rejected. People on mobile data share IPs, and changing network would reset it.
- *Blocking each drive until the server answers:* stricter, but adds a delay to every restart and locks out learners on a bad connection.
