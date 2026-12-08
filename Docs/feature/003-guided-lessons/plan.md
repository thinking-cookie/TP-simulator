# Plan: Guided lessons and prelim test

- **Spec:** [spec.md](spec.md)
- **Status:** Draft
- **Updated:** 2026-12-06
- **Branch:** `feat/003-guided-lessons`, from `feat/001-subscription-access`. It merges into `main` only after feature 001, and only on the owner's go-ahead.

## Approach
**One step list drives the lesson, the demo and the checks.** Each lesson is a list of steps. Every step has:
- an instruction and a reference point;
- a `check(car)` that says done, waiting, or a named fault;
- a `drive(car)` that presses keys to do the step correctly.

The walk-through uses `check` on the learner's driving. The demo uses `drive` through the real physics, by setting the same `keys` the keyboard sets, so it shows exactly what the learner can do. The checks run the demo to prove every step can be done cleanly on both maps.

**Steps are written per course, not per map.** Targets are worked out from each map's existing course geometry:
- **Parallel and vertical parking:** the lot rectangle (`PAR_LOT`, `VER_LOT`), the final heading (`VER_H`, or along the lot for parallel) and the approach pose (`APPROACH`). From these come a local frame: *along* (the driving direction), *towards the lot*, and the lot side (left or right).
- **S-course:** the centreline `SPATH` and its width `S_W`.

So any future map that defines these values gets the lessons with no extra work (AC13).

**Lesson mode** is a field on the game state, `S.lesson`. While it is set:
- `addDemerit` and `fail` pass the fault to the current step instead of scoring or ending the run. So there's no fail screen (AC9), and all scoring still goes through `addDemerit`.
- Traffic and the Beginner guide are switched off. Each is restored when the lesson ends.
- Placing the car doesn't count a free drive; see Risks.

**The prelim test** is a normal full-circuit run with a flag, `S.prelim`:
- penalties are forced on;
- the Beginner guide, route arrow and course tips are off;
- checkpoint retry, jump and restart are blocked during the run.

Its result reuses the existing `reportCard()` and `mistakeMap()`, adding a pass/fail heading, the clean courses and lesson links. To find which course a fault belongs to, each log entry also records the course in progress (`k`).

**`index.html` sections involved:** *State* (new fields, lesson placement), *Course & rule logic* (unchanged; lessons read its results), *Loop* (`simStep` calls `lessonStep`; `tutOpen` adds the new modals), *Rendering* and *Driver's seat view* (ghost car and reference marks), *Sidebar* (buttons), *Input* (keys blocked in prelim), *Test mode* (hooks). A new section, **Lessons**, holds the lesson definitions, the step runner, the demo driver and the step card.

## Changes
| Area (script block / section) | Change |
|---|---|
| Game engine · new section `// ---------- Lessons ----------` (after *Course & rule logic*) | `LESSONS = {s, par, ver}`: a title, a one-line goal and steps. Each step has `say` (the instruction), `ok` (the encouraging message), `faults` (each named fault with a calm "what to do instead" line), `mark(car)` (the reference point and/or ghost pose to draw), `check(car, dt)` and `drive(car)`. Helpers: `lotFrame(key)` (along and towards axes, lot side and depth, worked out from the map's geometry) and `sProgress(p)` (distance along `SPATH` and lateral offset). |
| Lessons · step runner | `startLesson(key, mode)` with `mode` `'demo'` or `'learn'`: saves the settings to restore, sets traffic and the guide off, places the car at `APPROACH[key]` without counting a drive, and sets `S.lesson = {key, mode, i, start, retries, firstTry, t0, fault}`. `lessonStep(dt)` runs once per `simStep` after `rules`: it runs the current step's `check`; on "done" it moves to the next step; on a fault it stops the car and shows the fault card. `retryStep()` puts the car back to the step's saved start pose (position, heading, gear, steering). `endLesson()` shows the summary and restores the settings. |
| Lessons · demo driver | In `'demo'` mode, `lessonStep` calls the step's `drive(car)` before physics, which sets `keys.KeyW/KeyS/KeyA/KeyD`, the gear and the signal. Steering is closed-loop: pure pursuit on `SPATH` for the S-course, and target angles for parking. So it copes with varying frame time. Demo controls: Pause (the existing `paused` flag), Replay (`startLesson(key,'demo')`), Skip (to the summary), and the existing view button. **Watch this step** (from a fault card) runs the demo from that step's start pose and then returns to the learner's retry. The demo always drives with the automatic gearbox; see Risks. |
| Lessons · step card (new DOM `#lsn` over the stage) | Shows the step number and total, the instruction, the encouraging or fault message, and buttons (Retry step, Watch this step, Exit lesson; in the demo: Pause, Replay, Skip). Placed at the top of the stage on desktop and as a compact bar on phones. The reference mark is kept in the lower part of the view so the card never covers it (AC15). The card does not count as a modal, because the learner drives while it shows. |
| Lessons · menu (new modal `#lsnMenu`) | Three entries, each with its goal and a ✓ if completed on this map on this device, plus **Prelim test**. Choosing a lesson shows Watch demo or Start lesson. The menu pauses the run and is added to `tutOpen()` (AC16). |
| Lessons · summary (in `#lsnMenu`) | Shows steps right first time, steps retried and time. Buttons: Repeat lesson, **Try it on your own** (normal scored `jumpTo`-style placement at that course, no step card; the result line names the steps that went well) and Back to the circuit. |
| State | `addDemerit` and `fail`: when `S.lesson` is set, call `lessonFault(text)` and return. Log entries gain `k` (the course in progress, from `nextTask()`). New `startPrelim()`. `jumpTo`, `retryCheckpoint` and `userRestart` do nothing during a prelim run. |
| Rendering (top-down) | Draws the current step's reference: a pulsing marker on the point to watch (a lot corner, a bay line or the S-course apex), and a dashed **ghost car** at the step's target pose for the parking steps. |
| Driver's seat view | Draws the same reference as a ground marker, reusing the Beginner guide's mark drawing (`turnMark`/`stopMark` style), so lessons also work in that view. |
| Sidebar / stage buttons | New `📘 Lessons` button in `.stagebtns` (key `L`). During a prelim run, the Checkpoints and Restart buttons are hidden and a "Prelim test in progress · Exit" chip shows. |
| Input | `L` opens Lessons. During a prelim run, Backspace (retry) and Enter (restart) are ignored. |
| Prelim result (`showOv`) | Title "Prelim test: PASS" or "Prelim test: FAIL"; the existing report card and mistake map; a "Clean courses" line; and for each course with faults that has a lesson, a **Take the <course> lesson** button. |
| `README.md` | Features list: Lessons and Prelim test. |
| `CHANGELOG.md` | Dated, plain-language entry. |

**What the steps contain.** These are first drafts, written the way instructors teach. The owner reviews the wording, and the numbers are tuned against the physics while building.
- **Parallel parking:**
  1. Drive past the lot about 1 m from it. Stop when your rear bumper is about 1 m past the far end of the lot.
  2. Signal towards the lot and check over your shoulder (Q or E).
  3. Reverse slowly on full lock towards the lot until the car is at about 45°.
  4. Straighten the wheel and reverse until your back wheel is near the lot's inner line.
  5. Full lock away from the lot and reverse slowly until the car is straight.
  6. Move forward or back to sit in the middle, then hold still.
- **Vertical parking:**
  1. Drive past the bay about 1.5 m away. Stop when your rear side window has passed the bay's far line.
  2. Signal and check over your shoulder.
  3. Reverse slowly on full lock until the car points straight into the bay.
  4. Straighten and reverse until the front is inside the lines, then hold still.
- **S-course:**
  1. Line up in the middle and go in at walking pace.
  2. First bend: steer early and keep to the middle.
  3. Straighten at the change of direction and start steering the other way.
  4. Second bend.
  5. Drive out straight.

  A step faults if you touch a kerb, go over 5 km/h, or drift more than (`S_W/2` − 0.6 m) off the middle.

## State, settings and test hooks
- **New fields on `S`** (reset by `newState()`, so `restart()` clears them): `lesson` (null or the object above) and `prelim` (false). Log entries gain `k`. Settings saved before a lesson (`trafficOn`, `beginner`, `penalties`) are kept outside `S`, and `endLesson()` restores them.
- **New `localStorage` key:** `tp-lessons`, JSON `{"<map>:<course>": 1}` for completed lessons.
- **New `window.__tp` hooks (test mode only):**
  - `lesson.start(key, mode)`: start a lesson in `'demo'` or `'learn'` mode;
  - `lesson.state()`: returns `{key, mode, i, n, status, retries, fault, say}`;
  - `lesson.retry()`, `lesson.exit()`;
  - `lesson.autodrive(on)`: in `'learn'` mode, the step's `drive` acts as the learner, so the checks can prove that correct driving passes each step;
  - `lesson.texts()`: every instruction and message, for the tone check;
  - `prelim()`: start a prelim test.

## Checks
| AC | Check |
|---|---|
| AC1 | browser: `L` or the button opens `#lsnMenu` with 3 lessons and their goals plus Prelim test; after `tp-lessons` has `circuit:s`, the S-course shows ✓ |
| AC2 | browser: choosing Parallel puts the car at `APPROACH.par` and shows Watch demo / Start lesson |
| AC3 | browser: `lesson.start(k,'demo')` + `step()` goes through every step index in order with a caption for each; pause stops progress; replay starts again at step 1 |
| AC4 | browser: for each map × {s, par, ver}, the demo reaches the end with `S.log` empty, no kerb contact, the parking complete (`S.done[k]`), and the time under the course limit (6 runs) |
| AC5–AC6 | browser: `lesson.start(k,'learn')` + `autodrive(true)`: every step goes waiting → done with its `ok` message; no faults (6 runs) |
| AC7 | browser: parallel lesson, reverse before reaching the stop point → a fault with its "what to do instead" text; `retry()` puts the car back within 1 cm and 0.01 rad of the step's start pose; Watch this step runs and hands back to the retry |
| AC8 | browser: after the last step, the summary shows the counts; Try it on your own → the normal run focused on that course with no step card, and a kerb strike there adds +10 as normal |
| AC9 | browser: in a lesson, `place` the car into a kerb at speed → no fail overlay, `S.status` stays `'run'`, `S.pts` stays 0, and the step shows a fault |
| AC10 | browser: `lesson.texts()` has no "wrong", "fail", "bad" or "!" (case-insensitive) |
| AC11 | browser: `prelim()` → penalties on (even if they were off), guide off, Checkpoints and Restart hidden, Backspace and Enter have no effect, `jumpTo` refused |
| AC12 | browser: prelim + `demerit(10,'Struck kerb')` while the S-course is next → the result says PASS with 10 points, lists the fault, and has a Take the S-course lesson button; with 19 points → FAIL |
| AC13 | covered by AC4–AC6 running on both maps |
| AC14 | browser: with the manual gearbox, `autodrive` completes the parallel lesson (the learn-mode driver uses the clutch steps) and the demo shows its automatic note; night on → no script errors; traffic is off during a lesson and back on afterwards |
| AC15 | browser (iPhone 13): the menu, step card and prelim result have no sideways scroll; the step card's rectangle does not cover the reference mark's screen position during each parking step |
| AC16 | browser: opening the menu pauses (`S.t` doesn't advance); Exit lesson returns to the normal run with the settings restored; existing checks pass; lesson hooks are absent without `?test=1` |

## Project rules gate
- [x] Still one file, no build step, no framework. No new backend; the game stays one file. (The feature 001 backend is unchanged.)
- [x] Collision mask stays the single source of truth for kerbs. Lessons read kerb hits through the existing `addDemerit`/`fail` path.
- [x] All scoring goes through `addDemerit`; penalties-off and practice mode handled. During lessons, `addDemerit` and `fail` pass faults to the step; the prelim forces penalties on and restores the previous setting afterwards.
- [x] Simulation and rendering kept separate. `lessonStep` runs inside `simStep`; the marks and ghost car are drawn in `render` and the driver's view.
- [x] `window.__tp` hooks still work, and are absent without `?test=1`. New lesson hooks follow the same rule.
- [x] Test mode sends nothing to the Google Form. Lessons send nothing; a lesson fault is not a tracker "fail".
- [x] Modal popups pause the game and block keys reaching the car. `#lsnMenu` joins `tutOpen()`. The step card is deliberately not a modal, because the learner drives while it shows; its buttons don't take driving keys.
- [x] Works on phones: no horizontal scroll, controls reachable on an iPhone 13 viewport (AC15).
- [x] Scoring changes also update README tables, controls popup / Fault rules card. No scoring change. The README features list and the controls popup get the `L` key.
- [x] Dated, plain-language `CHANGELOG.md` entry.

## Risks and alternatives
**Spec points confirmed by the owner (2026-12-06; see spec Clarifications):**
1. **Demo in automatic only.** Confirmed: half-clutch and gear changing are learned in the real car; the trainer teaches the circuit and the skills to pass the test. The demo always drives automatic, with a note: "Shown in automatic. In manual, keep the clutch at the biting point to creep." The *walk-through* still works in manual (AC14, wording updated).
2. **Free drives.** Confirmed: no limits in this feature. Lessons and demos **don't use a free drive** (a placement that skips `countDrive`). "Try it on your own" and the prelim test are normal play, so they count like a jump or restart does today. The effort goes into teaching the Singapore driving-school rules and patterns correctly.
3. **Step wording and reference points.** Confirmed: I write the drafts and the owner checks them with a driving instructor before the build is signed off. A task holds the review, and the wording sits in one place (`LESSONS`) so corrections are text edits.

**Technical risks:**
- **Demo robustness:** closed-loop steering, plus the 6 demo runs in CI (AC4), catch drift when the physics or a map changes. If a map's geometry leaves no clean path (for example a tight lot), its check fails loudly instead of the demo hitting a kerb in front of a learner.
- **Step checks too strict or too loose:** each step's tolerances are named constants. The "correct driving passes" checks (AC5–AC6) and the "wrong driving is caught" check (AC7) guard both directions. Real learners' feedback through the feedback popup tunes them.
- **The CDC S-course exit has a STOP line:** the lesson ends at the S-course exit gate, before the STOP line, so road rules don't interrupt it.
- **File size:** about 500–700 more lines in `index.html`. This stays within the one-file rule; the Lessons section is self-contained and easy to find by its header.

**Considered and not chosen:**
- **Recorded video demos:** chosen against by the owner. They'd need filming for every map and go stale when the physics changes.
- **Replaying a recorded ideal path (setting the car's pose each frame) instead of driving through the physics:** it always looks right, but it would need a recording per map and course, wouldn't prove the course is doable with the real controls, and couldn't start from any step for Watch this step.
- **Lessons on a separate page:** it would duplicate the engine. Rejected.
