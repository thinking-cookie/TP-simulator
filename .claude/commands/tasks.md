---
description: SDD step 3. Break a plan into small ordered tasks
argument-hint: <feature folder, e.g. 001-name> (defaults to the newest)
---

Break a spec-driven feature's plan into tasks.

Feature folder: `Docs/feature/$ARGUMENTS/`. If no argument was given, use the newest `Docs/feature/NNN-*` folder and say which one.

1. Read `spec.md` and `plan.md` there. If `plan.md` is missing, stop and suggest `/plan`.
2. Copy `Docs/feature/_templates/tasks.md` to the folder as `tasks.md` and fill it in:
   - Number tasks `T001`, `T002`, … in the order they should be done. Mark independent ones `[P]`.
   - Each task is small (one sitting), names the file and the `index.html` section it touches, and leaves the game working.
   - Write the check for each acceptance criterion before the code that makes it pass.
   - Every acceptance criterion in the spec is covered by at least one task; note the AC number on the task, e.g. `(AC2)`.
   - Keep the Docs and release tasks.
3. Finish with the task count, anything in the plan you could not turn into a task, and: "Next: run `/implement`."

Do not edit `index.html` or tests in this step.
