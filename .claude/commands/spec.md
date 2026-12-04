---
description: SDD step 1. Write a feature spec (what and why, no code) in Docs/feature/
argument-hint: <feature idea in plain words>
---

Start a spec-driven feature for the TP Circuit Trainer from this idea:

$ARGUMENTS

If the idea is empty, ask what the feature is and stop.

1. Pick the next ID: look at the folders in `Docs/feature/` (ignore `_templates`), take the highest `NNN-` prefix + 1 (start at `001`). Make a short kebab-case name (2–4 words). Create `Docs/feature/NNN-name/`.
2. Copy `Docs/feature/_templates/spec.md` to `Docs/feature/NNN-name/spec.md` and fill it in. Set Created to today's date and Status to Draft.
3. Write about **what** and **why** from the player's side only. No code, no function names, no implementation choices; those belong in `/plan`.
4. Read `README.md` and grep `index.html` only enough to avoid specifying something that already exists, and to name the right maps, settings and rules.
5. Every acceptance criterion must be testable. Anything you would otherwise guess goes under Open questions as `[NEEDS CLARIFICATION]`.
6. Ask the user the open questions (at most 5, most important first; use AskUserQuestion where options are clear). Write the answers under Clarifications with today's date, update the spec, and set Status to Clarified.
7. Finish with the spec path, a 3-line summary, and: "Next: review the spec, then run `/plan NNN-name`."

Do not edit `index.html`, tests, or any other code in this step.
