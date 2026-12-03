---
project: TP Circuit Trainer
repo: thinking-cookie/TP-simulator
level: 3
levels: [Playable circuit, Test-accurate scoring, Player feedback loop, Public-road maps, Grow the audience]
status: in progress
updated: 2026-12-03
next: Merge or close the 4 open draft PRs, then read the first realism feedback.
---
# TP Circuit Trainer: session handover

Checkpoint 2026-12-03. Written by Claude from the repo's commits, branches and pull requests. Check it and correct anything wrong.

## Level
**3 of 5: Player feedback loop.**

1. ✅ Playable circuit: practice map and CDC Ubi map, 3 camera views, manual and auto (Oct 29 to Nov 4).
2. ✅ Test-accurate scoring: penalties match the TP Class 3A sheet, report card, practice mode (Dec 1).
3. ⏳ Player feedback loop: session tracking, feedback popup with 3 required realism questions (merged Dec 3, PR #5), test mode and automated checks on every PR (PR #2).
4. ⬜ Public-road maps: started on branch `feature/road-rules-v2` (Ubi public roads, arrow lamps, give-way rules). 7 commits, untouched since Nov 18, not merged.
5. ⬜ Grow the audience: TikTok content plan in draft PR #3.

## Where I left off
Last merged work (Dec 3): the feedback popup now asks 3 required realism questions and is forced from the 2nd restart until it is sent.

Open draft PRs:
- #6 Name box: letters and spaces only, block vulgar words (Dec 3)
- #4 Enable pstack plugin for Claude Code sessions (Dec 1)
- #3 TikTok content pipeline plan (Dec 1)
- #1 Godot 4 port of the practice circuit. Side quest. Never run, because no Godot binary was available.

Old branches that may be stale: `wheel-support` (Nov 3), `feature/session-tracking` (Dec 1, may already be in main).

## Next step
1. Review and merge #6 (name checks).
2. Decide on #4, #3 and #1: merge, keep or close.
3. Once players send feedback, read the realism answers (the `/triage` command sorts player feedback).
4. Then pick up `feature/road-rules-v2` (level 4).

## Blockers
None known.

## Restart prompt
Read HANDOVER.md in thinking-cookie/TP-simulator, then CHANGELOG.md and the open pull requests. Check what changed since the checkpoint date. Continue from "Next step" without redoing earlier work. Update HANDOVER.md (front matter and sections) at the end of the session.
