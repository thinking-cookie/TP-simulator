# Spec: Tester role with in-game comments

- **ID:** 002-tester-role
- **Status:** Clarified
- **Created:** 2026-12-05
- **Depends on:** [001-subscription-access-token](../001-subscription-access-token/spec.md) (tokens, sign-in, owner page). Built on top of its branch; merges after it.

## Problem
The owner wants trusted people to test the trainer before and after launch. Today a tester would need a paid token, is held to the 2-device limit, and has no easy way to report a fault: they have to describe in a message where on the screen something went wrong and what they were doing, so faults are slow to find and debug.

## Who it is for
- **Testers** the owner trusts, who play on phones and computers without limits and point out faults as they find them.
- **The owner**, who issues tester access, reads the reports, marks them fixed and replies.
- **Claude**, debugging from the reports (screenshot, spot and game situation) without asking the tester to explain again.

## User stories
- As the owner, I want to issue a tester token from the owner page, so that a tester can play without limits and I can turn it off at any time.
- As a tester, I want to press a comment button, tap the exact spot with the problem and describe it, so that the owner sees what I saw.
- As a tester, I want my report to include the game situation automatically, so that I don't have to explain the map, course or settings.
- As a tester, I want to see my comments with their status and the owner's replies, so that I know what was fixed.
- As the owner, I want to see every tester comment with its screenshot and details, set a status and reply.

## Acceptance criteria
**Tester access**
- [x] AC1: The owner can issue a **tester** token in the owner page (choosing how many days), shown as "Tester" in the token list, with the same Copy message / Copy link, extend, reset devices and turn off as other tokens. A tester token works on up to 5 devices.
- [x] AC2: Given a tester signed in with a valid tester token, when they play, then there is no drive limit and the status line shows "Tester · until <date>". Turned-off or expired tester tokens lock like paid ones. Testers cannot open the owner page.

**Comments**
- [x] AC3: Given a tester in the game, then a comment button is visible (only to testers). Pressing it pauses the game and asks them to tap the spot with the problem; Esc or Cancel leaves without saving.
- [x] AC4: Given the tester taps a spot (on the driving view or anywhere in the side panel), then a numbered pin appears there with a box to describe the issue; Send saves it and play can resume from where it paused.
- [x] AC5: Each comment saves, without the tester typing it: a screenshot of the driving view with the pin marked (when the tap was on it), what was tapped (e.g. the Restart button) and what the side panel showed, the game situation (map, course and checkpoint, settings, gearbox, car speed and position, demerits so far), the device, browser and screen size, the tester's token label and the time.
- [x] AC6: An "All comments" panel in the game lists the tester's own comments, newest first, with their status (Open, Fixed, Won't fix) and any reply from the owner; a new reply is marked until opened.
- [x] AC7: The owner page lists all tester comments, newest first and filterable by status, each with its screenshot and pin, the comment, the saved details and the tester's note/label. The owner can set the status and write a reply the tester sees.

**General**
- [ ] AC8: The comment button, pin box and comments panel work by tap on an iPhone 13-sized screen with no horizontal scroll, and the pin box is not hidden by the on-screen keyboard.
- [x] AC9: Learners (trial and paid) never see the comment tool, and test mode and the automated checks keep working with no comments sent.

## Scope
**In:** tester tokens (issue, list tag, 5 devices, no drive limit), the in-game comment tool (button, pointing, pin, comment box, screenshot, game details), the tester's comments panel with status and replies, the owner's comments section with status and reply.
**Out (not this feature):** comments on pages other than the game (sign-up, owner page), learner feedback through this tool (learners keep the existing feedback popup), email notifications for new comments or replies, deleting old comments, full-page screenshots of the side panel.

## Rules and scoring
None. Driving rules and demerits are unchanged.

## Platforms and settings
Desktop and phone. Both maps (`circuit`, `cdc`) and all settings; the saved game details record which were on. The comment tool must not clash with the controls tutorial, feedback popup and lock screen, which also pause the game.

## Open questions
None blocking.

## Clarifications
2026-12-05:
- **Why:** the owner wants trusted testers to play without limits and report faults by pointing at them, like comments on a Claude artifact, so issues can be found and debugged quickly.
- **Own feature:** split out of feature 001 at the owner's request, with its own branch `feat/002-tester-role` built on top of `feat/001-subscription-access`.
- **Sign-in:** tester tokens issued from the owner page (one per tester, can be turned off); not a shared key. Up to 5 devices per tester token.
- **Owner page:** testers cannot open it.
- **Screenshot:** each comment saves a screenshot of the driving view with the spot marked, plus the game situation.
- **Follow-up:** the owner sets a status (Open / Fixed / Won't fix) and can write a reply; the tester sees both.
- **Where:** the comment tool is on the game page only.
