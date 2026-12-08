# Spec: Guided lessons and prelim test

- **ID:** 003-guided-lessons
- **Status:** Clarified
- **Created:** 2026-12-06
- **Depends on:** [001-subscription-access-token](../001-subscription-access-token/spec.md) (the game page it changes). Built on top of its branch; merges after it.

## Problem
Learners can drive every course and get scored, but nothing teaches them *how* to do the hardest ones. The S-course, parallel parking and vertical parking are where learners lose the most points and time, and today the trainer only gives a one-paragraph tip, the optional Beginner guide (when to get ready, brake and stop) and parking beeps. A learner who doesn't know the technique (where to stop before reversing, when to turn the wheel, which reference point to watch) can only guess and retry.

In a real lesson, an instructor teaches this with reference points and step-by-step coaching, but often in a hurry, paid by the hour, and sometimes impatiently. The trainer can be the opposite: **a safe, patient place to learn the technique correctly and repeat it until it becomes muscle memory**, at the learner's own pace, so they walk into their next lesson and their TP test with confidence. A prelim test under test conditions then tells them honestly whether they're ready. This is the trainer's main selling point.

## Who it is for
- **Learners before their TP test**, especially those struggling with the S-course or parking, who want to learn the technique between paid lessons without pressure.
- **Nervous learners** who feel rushed or judged in real lessons and want to practise where mistakes cost nothing.
- **Learners close to their test**, who want a prelim-style run under test conditions.

## User stories
- As a learner, I want to watch the S-course and each parking done correctly, so that I can see the path, speed and reference points before I try.
- As a learner, I want a lesson that walks me through each step and waits for me to do it, so that I learn the technique by doing it, not just reading.
- As a learner, I want to be told kindly what went wrong at a step and repeat just that step, so that I don't have to restart the whole course or feel judged.
- As a learner, I want to repeat a lesson as often as I like, so that the steps become muscle memory.
- As a learner, I want to finish a lesson and then try the course on my own, so that I can check I've really learned it.
- As a learner near my test, I want a prelim test of the full circuit under test conditions, so that I know if I'm ready.

## Acceptance criteria
**Choosing a lesson**
- [ ] AC1: Given a learner in the game, when they open **Lessons**, then they see three lessons (S-course, Parallel parking, Vertical parking), each with a one-line goal and a mark on the ones they have completed on this device.
- [ ] AC2: Given a lesson is chosen, then the car is placed at the start of that course on the current map, and the lesson offers **Watch demo** and **Start lesson**.

**Demo (in-game)**
- [ ] AC3: Given a lesson, when the learner presses **Watch demo**, then the trainer drives the course correctly by itself in the game, from start to finish, showing the path, the speed, and each reference point and wheel action at the moment it happens, with a caption for each step. The learner can pause, replay, skip, and switch camera view while it plays.
- [ ] AC4: The demo finishes the course with no faults: no kerb touched, finished inside the lot or bay, and within the time limit.

**Walk-through (learner drives)**
- [ ] AC5: Given the learner presses **Start lesson**, then each step shows one instruction (for example "Stop when the back of the lot lines up with your rear side window", "Full left lock", "Reverse slowly until …") with its reference point highlighted in the view, and the lesson waits until the learner does it.
- [ ] AC6: Given a step done correctly, then it is marked done with a short encouraging message and the next step appears.
- [ ] AC7: Given a step done wrongly (for example stopped too early, turned too soon, touched a kerb, too fast), then the learner is told what went wrong and what to do instead, in calm, plain words, and can **Retry step**, which puts the car back to where that step began. They can also **Watch this step** in the demo.
- [ ] AC8: Given the last step is done, then the lesson ends with a summary (steps right first time, steps retried, time taken) and offers **Repeat lesson** and **Try it on your own**: the same course with no step instructions, scored as in the normal game, with a short result saying which steps went well.
- [ ] AC9: The walk-through never shows a fail screen: faults are explained at the step instead. Driving is the same as the normal game: no extra help with steering or speed.
- [ ] AC10: All lesson messages are encouraging and never blaming (no "Wrong!" or "Fail"); a mistake is described as something to adjust ("A bit early: stop when …").

**Prelim test**
- [ ] AC11: Given a learner chooses **Prelim test**, then they drive the full circuit once under test conditions: penalties on, Beginner guide, route arrow and course tips off, no checkpoint retry, jump or restart during the run; the run ends at the finish or on a fail (more than 18 points or an immediate fail).
- [ ] AC12: At the end they get a result sheet like the examiner's: pass or fail, total demerit points, each fault with its points and where it happened (mistake map), which courses were clean, and for any course with faults a link to its lesson where one exists.

**General**
- [ ] AC13: Lessons and the prelim test work on both maps (practice circuit and CDC Ubi). A lesson is defined for the course, not the map, so any map with that course offers the lesson.
- [ ] AC14: Lessons work with the automatic and the manual gearbox, and in day and night mode. The demo always drives in automatic, with a note on creeping with the clutch in manual. Traffic and pedestrians are off during lessons and demos. The prelim test uses the learner's current map, gearbox and traffic setting.
- [ ] AC15: Lessons, demo and prelim test work on desktop and on an iPhone 13-sized screen with no horizontal scroll; step instructions and buttons never cover the reference point being taught, and the controls stay usable.
- [ ] AC16: Opening Lessons or the prelim test pauses the normal run; leaving a lesson returns to normal play. Test mode and the automated checks keep working, and lessons can be driven by the checks.

## Scope
**In:** a Lessons menu with three lessons (S-course, parallel parking, vertical parking) on both maps; an in-game demo per lesson; a step-by-step walk-through with reference points, per-step feedback and retry; a lesson summary with Repeat and "Try it on your own"; a Prelim test mode with an examiner-style result sheet.
**Out (not this feature):**
- **Access limits and selling:** which lessons free-trial users get, whether lessons use free drives, and how they lead to buying a plan. Decided later as its own step (see Clarifications).
- Lessons for the crank course, slope and directional change (later, same pattern).
- New circuits (e.g. Bukit Batok, Woodlands, other schools' layouts): a separate feature; lessons will work on them automatically once those maps exist.
- Recorded video, voice-over audio, instructor accounts, and recording the learner's own run.
- Renaming the site (TP Circuit Trainer → TP Simulator).

## Rules and scoring
No demerit values change. Walk-through: no scoring (faults are explained per step). "Try it on your own" and the prelim test score exactly as the normal game: TP Class 3A values (README), plus the CDC road rules on the CDC map. Parking time limits (parallel 5 min, vertical 3 min) apply in "Try it on your own" and the prelim test, not in the walk-through.

## Platforms and settings
Desktop and phone. Both maps (`circuit`, `cdc`). Automatic and manual gearbox; day and night. Traffic off during lessons and demos. The Beginner guide is off during lessons (the lesson's own steps replace it) and during the prelim test.

## Open questions
None blocking. The step wording and reference points are drafted in the plan and checked by the owner with a driving instructor before sign-off.

## Clarifications
2026-12-06:
- **Why:** a safe, patient place to learn each course correctly and build muscle memory, instead of being rushed by an impatient instructor; this builds the learner's confidence and is the trainer's main selling point.
- **Demo:** in-game demo drive (the trainer drives the course itself, with captions and reference points), not recorded video.
- **Walk-through:** step by step; each step waits until done right, explains mistakes and lets the learner retry just that step.
- **Prelim test:** included in this feature (full circuit under test conditions with an examiner-style result sheet).
- **Access and limits:** not part of this feature. The focus is learning correctly. Business limits are decided later. The owner's first idea, kept for then: the S-course and vertical parking lessons free for trial users, to give a strong hook and confidence in the learning system.
- **Maps:** both current maps. The owner would also like other circuits (Bukit Batok, Woodlands and other schools); those are a separate feature, and lessons are defined per course so they carry over.
- **Name:** the owner asked whether "TP Simulator" is a good name. Suggested: yes, using it everywhere to match the domain, with the motivation in a tagline and a "not affiliated with the Singapore Police Force" line. Renaming is not part of this feature.

2026-12-06 (plan review):
- **Demo gearbox:** the demo drives in automatic only. Half-clutch and gear changing are learned in the real car; the trainer focuses on the whole circuit and the skills needed to pass the test.
- **Free drives:** no limits in this feature; lessons and demos don't use a free drive. The focus is teaching the Singapore driving-school rules and patterns correctly.
- **Step wording:** Claude drafts the steps and reference points; the owner checks them with a driving instructor before sign-off.
