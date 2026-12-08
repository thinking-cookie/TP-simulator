---
description: SDD step 4. Build a feature by working through its tasks.md
argument-hint: <feature folder, e.g. 001-name> [task range, e.g. T010-T030]
---

Implement a spec-driven feature.

Arguments: $ARGUMENTS
The first word is the feature folder under `Docs/feature/`; if missing, use the newest `Docs/feature/NNN-*` folder and say which one. An optional second word limits the work to a task range.

1. Read `spec.md`, `plan.md` and `tasks.md` in that folder, and `CLAUDE.md`. If `tasks.md` is missing, stop and suggest `/tasks`.
2. If on `main`, create and switch to a branch named `feat/NNN-name` before changing any code.
3. Work through unticked tasks in order. After each one:
   - tick it in `tasks.md` (`- [x]`),
   - run `npm run check` when the task touched `index.html` or `tests/`, and fix failures before moving on.
4. Stay inside the plan. If the code forces a different design, stop, explain, and update `plan.md` (and the spec if behaviour changes) only after the user agrees.
5. When all tasks are done: tick the acceptance criteria in `spec.md` that the checks or a play-through confirm, set the spec Status to Approved if it is not already, and report what was built, the check results, and anything left unticked.

Do not commit, push or open a PR unless the user asks (they can type `/ship`).
