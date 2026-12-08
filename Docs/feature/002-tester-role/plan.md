# Plan: Tester role with in-game comments

- **Spec:** [spec.md](spec.md)
- **Status:** Draft
- **Updated:** 2026-12-05
- **Branch:** `feat/002-tester-role`, from `feat/001-subscription-access`. It merges into `main` only after feature 001, and only on the owner's go-ahead.

## Approach
A tester is a token with `kind = 'tester'`. It goes through the same sign-in, expiry, turn-off and device checks as a paid token from feature 001, so the gate (`functions/_middleware.js`), `/api/drive` and the `?test=1` rule need no new rules. A tester has unlimited drives like a paid learner and can use up to 5 devices.

On top of that, testers get a comment tool on the game page:
1. **Point:** press 💬, the game pauses, and the tester taps the spot with the problem.
2. **Describe:** a numbered pin and a comment box appear there; the tester types and presses Send.
3. **Saved automatically:** a screenshot of the driving view with the pin, what was tapped, and the game situation.

Comments are stored in D1. The tester sees their own comments with status and replies; the owner page lists all of them, and the owner sets the status and replies.

Game page parts involved: the **Access** script (from feature 001) for the tester state; the **Game engine** for a read-only snapshot of the game situation; a new **Tester comments** script after the feedback popup; `tutOpen()` in the engine's loop, for the new modals.

## Changes
**Server:**

| Area | Change |
|---|---|
| `schema.sql` + new `migrations/0002_tester.sql` | `tokens.kind TEXT NOT NULL DEFAULT 'paid'` (`'paid'` or `'tester'`). New table `comments`: `id`, `code` (token), `created_at`, `text`, `x`, `y` (tap position as fractions of the window), `target` (what was tapped), `context` (JSON), `shot` (JPEG data URL or NULL), `status` (`open` / `fixed` / `wontfix`), `reply`, `reply_at`, `reply_seen`. `schema.sql` holds the full schema for new databases; the migration upgrades the existing preview and production databases. |
| `functions/lib/plans.js` | `TESTER_DEVICES = 5`. |
| `functions/lib/access.js` | `resolveAccess` reads `kind`, and returns `mode: 'paid'` with `tester: true`, so every paid rule applies unchanged. `accountLabel` gives `tester-<id>`. `publicAccess` adds `tester: true`. |
| `functions/api/login.js` | The device limit uses `TESTER_DEVICES` for tester tokens, still as one atomic `INSERT … SELECT … WHERE count < limit`. |
| `functions/api/admin/issue.js`, `list.js` | `issue` takes `kind`; `list` returns it, plus each token's open comment count. |
| New `functions/api/comments.js` | `POST`: tester sessions only (otherwise 403), same-origin, at most 30 per hour per token. Size limits: text up to 2,000 characters, context up to 8 KB, screenshot up to 600 KB, otherwise refused. `GET`: the tester's own comments, newest first, without screenshots, with status, reply and whether the reply is unread. |
| New `functions/api/comments/seen.js` | `POST {id}`: marks the reply as read, for the tester's own comment only. |
| New `functions/api/admin/comments.js` | `GET ?status=`: all comments, newest first, with the tester label and note, without screenshots. `POST {id, status, reply}`: sets the status and reply (`reply_at` = now, `reply_seen` = 0 when the reply changes). |
| New `functions/api/admin/comment-shot.js` | `GET ?id=`: one screenshot, loaded only when the owner opens a comment, to keep the list fast. |

**Game page (`index.html`):**

| Area | Change |
|---|---|
| Access script | `state().tester` comes from `/api/me` and `/api/drive`. The status line shows "Tester · until <date>". In test mode, `?tester=1` turns on a tester stub: comments are recorded in `tpComments._sent` and never sent. |
| Game engine, new read-only `window.tpSnap()` | Returns the game situation for comments: map, course and checkpoint, penalties/practice, traffic, night, gearbox, beginner mode, car speed, position and heading, the demerit list and total, and elapsed time. It reads `S` only and changes nothing. |
| New script **Tester comments** (`window.tpComments`), after the feedback popup | Built only when `tpAccess.state().tester`, so learners never get it. Pieces: a 💬 button in the side panel with a badge for unread replies; pointing mode, a transparent full-screen layer saying "Tap the spot with the problem · Esc to cancel"; on tap, it records x/y and uses `elementFromPoint` under the layer to describe the target ("button #restart 'Restart'" or "driving view"); a numbered pin and a comment box placed so it stays visible, which moves above the on-screen keyboard using `visualViewport`; Send builds the screenshot and context and posts it; an **All comments** panel lists the tester's comments with status and replies, and opening one marks its reply read. |
| Screenshot | The driving view only: `cv` scaled down to at most 1280 px wide and drawn into a canvas with the pin, then saved as JPEG (quality 0.7, about 100–200 KB). If the tap was on the side panel, there's no pin on the image. Instead, `target` names what was tapped and `context.panel` holds the panel's visible text (status, course, demerit list). |
| Game engine / Loop (`tutOpen`) | The pointing layer, comment box and comments panel count as modals: they pause the game and stop keys reaching the car, and Esc closes them. |

**Owner page (`admin.html`):**
- **Issue form:** a Learner / **Tester** choice. Tester tokens get a "Tester" tag in the list.
- **New "Tester comments" section:** a status filter (Open / Fixed / Won't fix / All) and one card per comment, showing:
  - the tester's label and note, the time, the comment and what was tapped;
  - the screenshot, loaded on open, with the pin;
  - the game details, collapsible;
  - a status selector, a reply box and **Save**.
- **Debugging with Claude:** comments can also be read with `npx wrangler d1 execute tp-trainer --remote --command "SELECT … FROM comments WHERE status='open'"`, so Claude can debug from them directly.

## State, settings and test hooks
- **New fields on `S`:** none. `tpSnap()` only reads `S`.
- **New `localStorage` keys:** none. Unread replies come from the server.
- **New cookies:** none. Testers use feature 001's `tp_sess` paid session with `kind` read from the token.
- **`window.__tp`:** unchanged and still test-mode only. `window.tpSnap` is a separate read-only function that exists in every mode, because comments need it in production.
- **Test mode:** `?test=1&tester=1` shows the tester UI with a stub that records comments in `tpComments._sent` and sends nothing. `?test=1` alone shows no tester UI.

## Checks
| AC | Check |
|---|---|
| AC1 | server: admin issue with `kind:'tester'` → list shows `kind`; 5 devices sign in, the 6th is refused; paid tokens are still limited to 2 |
| AC2 | server: a tester's `/api/drive` ×20 all ok; `/api/me` has `tester: true` and `label` `tester-…`; a turned-off tester token redirects; a tester session gets 401 from `/api/admin/list` |
| AC3 | browser (`?test=1&tester=1`): 💬 shown; pressing it pauses (the game time doesn't advance) and blocks keys; Esc leaves with nothing sent |
| AC4 | browser: tap on `#cv` → pin and box at that spot; Send → `tpComments._sent` has one comment; the game resumes |
| AC5 | browser: the sent comment has `shot` (a `data:image/jpeg` URL), `target`, and context fields `map`, `course`, `speed`, `demerits`, `screen`, `ua`; a tap on `#restart` gives a `target` naming Restart and no pin on the image. Server: oversize text or screenshot → 413; trial and paid sessions → 403; the 31st comment in an hour → 429 |
| AC6 | server: tester A sees only A's comments; after the owner replies, `GET` shows the reply unread; `seen` clears it; B cannot mark A's comment. Browser: the panel lists the stubbed comments with status and an unread badge |
| AC7 | server: admin `GET` lists all with labels; `POST` sets status and reply; filter by status works; no admin session → 401; cross-site Origin → 403. Browser: admin cards render a stubbed comment with its pin |
| AC8 | browser (iPhone 13, `?test=1&tester=1`): tap flow works; no sideways scroll; Send stays inside the visible area with the keyboard space simulated |
| AC9 | browser: no 💬 with `?test=1` alone or as a file; existing checks pass; no request to `/api/comments` in test mode. Server: `/api/comments` refuses trial and paid sessions (AC5) |

## Project rules gate
- [ ] Still one file, no build step, no framework, no backend. **Not ticked**, as in feature 001: the game stays one file with no build or framework, but comments need the feature 001 backend (Pages Functions + D1).
- [x] Collision mask stays the single source of truth for kerbs. Untouched.
- [x] All scoring goes through `addDemerit`; penalties-off and practice mode handled. Scoring untouched; `tpSnap` only reads the demerit list.
- [x] Simulation and rendering kept separate. `tpSnap` reads state outside `simStep`; the screenshot copies the already-drawn canvas.
- [x] `window.__tp` hooks still work, and are absent without `?test=1`. Unchanged; `tpSnap` is separate and read-only.
- [x] Test mode sends nothing to the Google Form. It also sends no comments (stub).
- [x] Modal popups pause the game and block keys reaching the car. The pointing layer, comment box and comments panel join `tutOpen()`.
- [x] Works on phones: no horizontal scroll, controls reachable on an iPhone 13 viewport. Checked, including the keyboard.
- [x] Scoring changes also update README tables, controls popup / Fault rules card. No scoring change.
- [x] Dated, plain-language `CHANGELOG.md` entry (for testers and the owner; learners see no change).

## Risks and alternatives
- **Depends on feature 001:** this branch starts from `feat/001-subscription-access`. If 001 changes before the switch, those changes are merged into this branch. 002 merges after 001.
- **Storage:** screenshots use D1 space. A D1 database holds at most 500 MB on the free plan (corrected 2026-12-08; 5 GB is the account total), so at about 150 KB each it holds about 3,000 screenshots, shared with all other data. Fine for a handful of testers; delete old comments' screenshots if it ever grows.
- **Screenshot coverage:** the screenshot shows the driving view only. Side-panel issues are covered by `target` and the panel text. A full-page capture would need a library such as html2canvas. Rejected: more code to load for a small gain.
- **Leaked tester token:** someone could use it on up to 5 devices. The owner can turn it off or reset its devices at once.
- **`window.tpSnap` in production:** it's read-only and exposes only game state, which the player can already see. Accepted.
- **Rejected: one shared tester key.** Simpler, but one tester can't be turned off without changing it for everyone.
