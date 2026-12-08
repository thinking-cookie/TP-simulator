# Tasks: Tester role with in-game comments

- **Plan:** [plan.md](plan.md)
- **Updated:** 2026-12-05

Small, ordered steps. Each one leaves the game working. `[P]` marks a task that does not depend on the one before it. **[Owner]** marks a step only the owner can do.

**Branching:** all work on `feat/002-tester-role`, created from `feat/001-subscription-access`. Nothing merges into `main` without the owner's go-ahead, and not before feature 001.

## Setup
- [x] T001 Create the branch `feat/002-tester-role` from `feat/001-subscription-access` (2026-12-05).
- [x] T002 `schema.sql`: add `tokens.kind` and the `comments` table. New `migrations/0002_tester.sql` (ALTER `tokens` + CREATE `comments`) for the existing databases. (AC1, AC5)

## Checks first
- [x] T010 `tests/server.mjs`: tester access checks: issue `kind:'tester'`, 5 devices ok / 6th refused (paid still 2), unlimited drives, `/api/me` `tester:true` + `tester-` label, turned-off token locks, admin 401 for a tester session. (AC1, AC2)
- [x] T011 `tests/server.mjs`: comment checks: tester post ok; trial/paid 403; oversize 413; 31st per hour 429; own list only; seen only own; admin list/filter/status/reply; tester sees the reply unread, then read; cross-site 403. (AC5, AC6, AC7, AC9)
- [x] T012 [P] `tests/checks.mjs`: tester UI checks with `?test=1&tester=1`: button shown only for testers (none with `?test=1` alone or as a file); press pauses and blocks keys; Esc cancels; tap on `#cv` → pin + box; Send records shot + target + context; tap on Restart names it with no pin; comments panel lists stubbed comments with the unread badge; iPhone 13 flow with no sideways scroll and Send visible; no `/api/comments` request in test mode. (AC3–AC6, AC8, AC9)

## Build: server
- [x] T020 `functions/lib/plans.js` (`TESTER_DEVICES`), `access.js` (`kind`, `tester:true`, label), `api/login.js` (device limit by kind), `api/admin/issue.js` + `list.js` (`kind`, open comment count). T010 passes. (AC1, AC2)
- [x] T021 New `functions/api/comments.js`, `api/comments/seen.js`, `api/admin/comments.js`, `api/admin/comment-shot.js`. T011 passes. (AC5, AC6, AC7)

## Build: game page and owner page
- [x] T030 `index.html` · Game engine: read-only `window.tpSnap()`. Access script: `tester` state, "Tester · until" line, `?tester=1` stub in test mode. (AC2, AC5)
- [x] T031 `index.html` · new **Tester comments** script + CSS: 💬 button with badge, pointing layer, pin and comment box (keyboard-aware), screenshot with pin, Send, All comments panel; all modals in `tutOpen()`. T012 passes. (AC3–AC6, AC8, AC9)
- [x] T032 `admin.html`: Learner/Tester choice when issuing, "Tester" tag, Tester comments section (filter, cards, screenshot on open with pin, details, status, reply, Save). Browser check with a stubbed API. (AC1, AC7)

## Preview test
- [x] T040 Apply `migrations/0002_tester.sql` to the remote `tp-trainer-preview` and `tp-trainer` databases (owner confirms the production one); deploy this branch as its own preview (`feat-002-tester-role.tp-trainer.pages.dev`). (AC1–AC9)
  - Done 2026-12-08: migration applied to `tp-trainer-preview` and `tp-trainer` (owner confirmed); existing tokens are `kind = 'paid'`. Preview deployed: https://feat-002-tester-role.tp-trainer.pages.dev (smoke test: gate, /start, /admin, comments API refuses non-testers).
- [ ] T041 **[Owner]** On the preview: issue a tester token, sign in on a phone, send a comment by tapping a spot, then reply to it in `/admin` and check the tester sees the reply. (AC1–AC8)

## Docs and release
- [x] T090 `CHANGELOG.md` entry (dated, plain language: tester access and comments).
- [x] T091 `CLAUDE.md`: tester role, comments, `tpSnap`, migrations, how to read comments with wrangler. No README or controls change (learners see nothing new).
- [ ] T099 `npm run check` and `npm run check:server` pass; play-test on desktop and a phone-sized viewport; tick the acceptance criteria in `spec.md` and set its Status to Approved.
