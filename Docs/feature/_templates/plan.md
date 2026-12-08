# Plan: <Feature name>

- **Spec:** [spec.md](spec.md)
- **Status:** Draft | Approved
- **Updated:** YYYY-MM-DD

## Approach
How the feature will work, in a few paragraphs. Name the parts of `index.html` involved by their `// ---------- Section ----------` headers, not line numbers.

## Changes
| Area (script block / section) | Change |
|---|---|
| e.g. Game engine / Rules | ... |

## State, settings and test hooks
- New fields on `S` (and whether `newState()`/`restart()` reset them):
- New `localStorage` keys (prefix `tp-`):
- New or changed `window.__tp` hooks (test mode only):

## Checks
New or changed `check(...)` calls in `tests/checks.mjs`, one per acceptance criterion where possible.
| AC | Check |
|---|---|
| AC1 | ... |

## Project rules gate
- [ ] Still one file, no build step, no framework, no backend
- [ ] Collision mask stays the single source of truth for kerbs
- [ ] All scoring goes through `addDemerit`; penalties-off and practice mode handled
- [ ] Simulation and rendering kept separate (`simStep` vs `render`)
- [ ] `window.__tp` hooks still work, and are absent without `?test=1`
- [ ] Test mode sends nothing to the Google Form
- [ ] Modal popups pause the game and block keys reaching the car
- [ ] Works on phones: no horizontal scroll, controls reachable on an iPhone 13 viewport
- [ ] Scoring changes also update README tables, controls popup / Fault rules card
- [ ] Dated, plain-language `CHANGELOG.md` entry

## Risks and alternatives
What could go wrong, and options considered but not chosen.
