---
description: Sort new player feedback into the private Feedback log (Day 1 of each cycle)
---

Sort new feedback for the TP Circuit Trainer. Read-only on every source. Never post anything publicly.

## Sources
1. Google Sheet "tp (Responses)" via the Google Drive connector (search by that title). One Form feeds it, so rows are mixed:
   - Name-gate sign-ups: only Timestamp + Name. Skip.
   - Feedback: a rating (column C) and/or text (column D). Triage these.
   - Session tracking: Map, Course, Retries, Fails, Fail reasons, Minutes, Session ID. Do not triage; summarise only (see step 5).
   - Skip rows whose name or text is clearly a test ("test", "teset", "test2", "Test").
2. TikTok DMs: screenshots or text the user pastes in this session. Ask once if they have any.
3. The private Claude Doc "TP Simulator — Operations Board", Feedback log table. Read it first: it holds existing items and the date of the last triage.

## Steps
1. Read the Feedback log. Note the highest F-number and the "Last triage" date (if none, triage everything).
2. Collect feedback newer than that date from both sources.
3. For each item, pick one type and one area:
   - type: bug, realism, ux, feature, praise, noise
   - area: controls, scoring, courses, map/traffic, camera/view, mobile, other
4. Merge duplicates into an existing row (raise "Seen") instead of adding a new one. Check the code before logging a request: if the thing already exists (for example the handbrake on Space), log it as ux (players can't find it), not feature.
5. Score = times seen × type weight ÷ effort. Weights: realism 3, bug 3, ux 2, feature 1, praise 0, noise 0. Effort: S 1, M 2, L 4.
6. Write new and updated rows into the Feedback log table. Status = New. Never copy player names, contact details or quotes into the doc; write a one-line summary.
7. Update the "Last triage" line under the table with today's date and counts (rows read, new items, merged items). Add one line on session tracking if there are rows: sessions, most-retried course, most common fail reason.
8. In chat, show the top 5 by score as a short table and ask which to approve. Only approved items become GitHub Issues (no names or quotes in issues).
9. Update the build log artifact (tasks) for any item approved into the current cycle.
