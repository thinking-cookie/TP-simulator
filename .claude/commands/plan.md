---
description: SDD step 2. Turn an approved spec into a technical plan for index.html
argument-hint: <feature folder, e.g. 001-name> (defaults to the newest)
---

Write the technical plan for a spec-driven feature.

Feature folder: `Docs/feature/$ARGUMENTS/`. If no argument was given, use the newest `Docs/feature/NNN-*` folder and say which one.

1. Read its `spec.md`. If it still has unresolved `[NEEDS CLARIFICATION]` items, ask them first (at most 5) and record the answers in the spec.
2. Read `CLAUDE.md`. Explore the parts of `index.html` the feature touches, using the `// ---------- Section ----------` headers, and `tests/checks.mjs` for how checks drive the game through `window.__tp`.
3. Copy `Docs/feature/_templates/plan.md` to the feature folder as `plan.md` and fill it in:
   - Approach and a table of changes by section.
   - New state, `tp-` localStorage keys and `__tp` hooks.
   - One check per acceptance criterion where possible.
   - Go through the Project rules gate honestly. Tick what holds; for anything that cannot hold, explain why under Risks.
4. Keep it the smallest design that meets the spec. If the spec looks wrong or too big once you see the code, say so and suggest a spec change instead of quietly widening scope.
5. Finish with the plan path, the key design decision in 2–3 lines, any gate items not ticked, and: "Next: review the plan, then run `/tasks`."

Do not edit `index.html` or tests in this step.
