---
project: TP Circuit Trainer
repo: thinking-cookie/TP-simulator
roadmap: "Operations Board, Roadmap section: https://claude.ai/artifact/1o6EXAYvCSheZF2oFgRHuV"
level: 1
levels: [Cycle 0 - setup, Cycle 1, Later]
status: in progress
updated: 2026-12-04
next: Finish Cycle 0 by switching on PR previews, then start Cycle 1 with /triage on Day 1.
---
# TP Circuit Trainer: session handover

Checkpoint 2026-12-04. Written by Claude from the repo, the Operations Board and the TP Build Log. Check it and correct anything wrong.

## Level
**Cycle 0 of the roadmap: setup only, 5 of 6 tasks done.** Roadmap: [Operations Board](https://claude.ai/artifact/1o6EXAYvCSheZF2oFgRHuV). Task status: [TP Build Log](https://claude.ai/artifact/7CvPxAnpzE8xgcQZ65SsxT).

**Cycle 0: setup (no new features)**
- ✅ Test mode: `?test=1` exposes position, course and demerits (13 checks)
- ⏳ GitHub Action: checks run on every PR. Previews still off: set Pages source to GitHub Actions and the repo variable `PREVIEWS` = `on`
- ✅ `/triage` command (first pass done: F-003, handbrake not found)
- ✅ 3 realism questions on the Google Form (PR #5). Still to check: send one real feedback and confirm the 3 new Sheet columns fill
- ✅ Operations doc
- ✅ Build log page

**Cycle 1 (next)**
- ⬜ Split `index.html` into about 8 plain files, no build step
- ⬜ Retire the `test/` folder after the first PR uses previews
- ⬜ Move wheel and pedal support from `test/` to the live page
- ⬜ Top-scoring items from the Feedback log

**Later**
- Session tracking with a privacy note (tracking code is already on main since Dec 1; the privacy note isn't confirmed)
- Schedule `/triage` every second Monday after 2 smooth cycles
- One-stop dashboard for feedback, releases and content

**Not on the roadmap:** branch `feature/road-rules-v2` (Ubi public-road map, 7 commits, untouched since Nov 18).

**Follow-ups from the Feedback log:** F-001 ask the G29 user for the pedal axis readout; F-003 make the handbrake key (Space) easy to find; F-002 shipped, TikTok video still to make.

## Where I left off
Last merged work (Dec 3): the feedback popup now asks 3 required realism questions and is forced from the 2nd restart until it is sent.

Open draft PRs:
- #6 Name box: letters and spaces only, block vulgar words (Dec 3)
- #4 Enable pstack plugin for Claude Code sessions (Dec 1)
- #3 TikTok content pipeline plan (Dec 1)
- #1 Godot 4 port of the practice circuit. Side quest. Never run, because no Godot binary was available.

Old branches that may be stale: `wheel-support` (Nov 3), `feature/session-tracking` (Dec 1, may already be in main).

## Next step
1. Switch on PR previews (Pages source and `PREVIEWS` variable) to close Cycle 0.
2. Send one real feedback and confirm the 3 realism columns fill in the Sheet.
3. Review the open draft PRs: merge #6 (name checks); decide on #4, #3 and #1.
4. Start Cycle 1: Day 1 run `/triage`, pick items, update the Roadmap. Max 1 feature plus fixes per cycle.

## Blockers
None known.

## Restart prompt
Read HANDOVER.md in thinking-cookie/TP-simulator, then the Operations Board (roadmap), the TP Build Log, CHANGELOG.md and the open pull requests. Check what changed since the checkpoint date. Continue from "Next step" without redoing earlier work. Update HANDOVER.md (front matter and sections) at the end of the session.
