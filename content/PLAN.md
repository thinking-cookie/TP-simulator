# TikTok Content Pipeline — Plan

Status: agreed design, not yet built. Date: 2026-12-01.

## 1. Goal

| Horizon | Win | How we measure |
|---|---|---|
| Easy win | People try the simulator | Visits tagged `?src=tiktok` |
| Big win | 1,000 followers + regular players | TikTok followers; "returning player" pings per week |
| Side win | A small group of testers | Members in the Telegram testers group |

There are no sign-ups or installs. The sim runs in the browser, so "trying it" = opening the link.

## 2. Audience

1. **Singapore learner drivers** (Class 3A / 3) who want extra practice before the TP test.
2. **Licensed drivers who haven't driven in a while** and want a refresher.

Tips cover only the test circuit and basic road rules (traffic lights, zebra crossing, STOP lines), because that's all the sim can practise today. Road-only tip ideas go on a "build next" list. If they get high views, that's evidence for the real-road map on the roadmap.

## 3. Content types

| Type | Share | Length | Source | Ends with |
|---|---|---|---|---|
| **Driving tip** | ~80% | 20–35s | Tip library + reference videos | "Practise it in the sim" + link to that drill |
| **Release update** | ~20% | 15–25s | `CHANGELOG.md` entry | What improved + where in the sim to try it |

Each tip covers one idea only. Small fixes are bundled into one release post.

**Formats**
- **Recreate** (default): make our own version of a proven tip with sim footage. This can be fully drafted by the pipeline.
- **Stitch** (manual, about 1 in 5): stitch a high-view creator video in the TikTok app when the creator allows stitching. Their view count proves the topic works. If stitching is off, recreate instead.
- Never repost another creator's footage outside TikTok's own stitch or duet.

## 4. Cadence and approval

- 3 posts a week to start (2 tips + 1 flexible slot), rising to 5 once stable.
- The scripting agent runs as a **weekly batch** (3 cue sheets) and can also run on request.
- **A human approves every post.** No auto-posting until we have guardrails and trust.
- You upload from your phone in the TikTok app. That is the approval step, and it's where you add a trending sound.
- Posted from your existing account for now. Move to a dedicated account later if it grows.

## 5. The pipeline

```
 [1] Reference bank ──┐
 [2] Tip library ─────┼─► [4] Scripting agent ─► cue sheet ─► you record voice
 [3] Changelog ───────┘          ▲                                  │
                                 │                                  ▼
  Sim "Record clip" ─► footage + event log ───────────► [5] Renderer (Remotion)
  Phone hand-cam ───► footage ─────────────────────────►        │
                                                                ▼
                                       Final/ : MP4 + caption + hashtags + notes
                                                                │
                                                you review → upload in TikTok app
```

### Stage 1 — Reference bank (`content/references.csv`)
Columns: `link, platform, creator, views, hook, why_it_works, stitch_allowed, tip_id, status`.
You paste links. The agent fills in the analysis.

### Stage 2 — Tip library (`content/tips-library.csv`)
Columns: `tip_id, title, course, map, sim_link, source (demerit sheet ref), reviewed_by_instructor, status`.
Every tip maps to a sim drill, e.g. `?map=cdc&course=slope&tip=3`. Tips with no matching drill go on the "build next" list.

### Stage 3 — Release source (`CHANGELOG.md`)
Each dated entry becomes a release script. It needs to say what changed and where in the sim to try it.

### Stage 4 — Scripting agent
- **Inputs:** a tip ID or changelog entry, matching references, the playbook rules, the official Class 3A demerit sheet (for fact-checking), and the event log from the recorded clip.
- **Output:** a timed cue sheet: what to say, when, what's on screen, and caption text.

```
TIP #03 · Slope start · target 28s
0:00–0:02  SAY: "Rolling back on the slope = instant fail."
           SCREEN: driver view, car stopped on slope
           CAPTION: ROLLBACK = FAIL ❌
0:02–0:08  SAY: "Handbrake up first. Then find the bite slowly."
           SCREEN: hand-cam on handbrake + sim side by side
...
0:25–0:28  SAY: "Try the slope drill — link in bio."
           SCREEN: end card + ?course=slope&tip=3
```

- **Rules:** hook in the first 2 seconds; one idea per video; every penalty claim cites the demerit sheet; tag test-rule claims "unofficial".
- **Recording order:** footage first → cue sheet fitted to it → you read your lines. Hand-cam "realism" clips can be talked live.

### Stage 5 — Renderer
- **Remotion** templates (video defined in code): `Tip` and `Release`. Each new video is just new inputs, then render.
- **Existing motion skills** supply title cards, number reveals and effects that slot into the templates.
- **Output:** 1080x1920 H.264 MP4 with TikTok-safe text zones (text kept between y360 and y1420, nothing in the bottom 500px or right 120px).
- **Captions:** large, centred, word-by-word, timed from the audio by whisper.cpp (free speech-to-text, runs locally).
- **Voice:** your own recording, pitch lowered with ffmpeg. Backup: OpenVoice (open-source AI voice cloned from your recordings). Confirm its licence allows commercial use before installing.
- **Music:** none baked into tip videos, so you add a trending sound in the app. Release videos use royalty-free music (Pixabay / YouTube Audio Library) so they can be cross-posted.
- **Look:** same colours and fonts as the game (`index.html`), so viewers recognise the sim when they tap through.

## 6. Where things live

| What | Where |
|---|---|
| Plan, playbook, tip library, references, cue sheets, templates, agent skill | This repo, `content/` |
| Raw footage (sim clips, hand-cam, voice) | Your Mac: `~/TP-Content/Raw/` |
| Rendered videos + captions | Your Mac: `~/TP-Content/Final/` |

The video pipeline runs in Claude Code on your Mac, because video files are large. One-time setup: Homebrew `ffmpeg`, `node`, `whisper.cpp`.

**Clip naming:** `YYYY-MM-DD_<course>_<type>_take<N>.mp4`, e.g. `2026-12-03_slope_handcam_take2.mp4`.

```
content/
  PLAN.md               ← this file
  playbook.md           ← TikTok research: hooks, retention, specs, SG learner pain points
  tips-library.csv
  references.csv
  scripts/              ← cue sheets, one per video
  templates/            ← Remotion project (Tip, Release)
.claude/skills/content-pipeline/SKILL.md   ← the scripting agent + run steps
```

## 7. Changes to the simulator

| # | Change | Why |
|---|---|---|
| G1 | **Record clip** button: saves 9:16 video from the game canvas | Clean footage without manual screen-recording |
| G2 | Record clip also saves an **event log** (course start, faults, finish, with timestamps) | Lets the scripting agent time lines to real moments |
| G3 | **Deep links**: `?map=&course=&tip=` open the sim at that drill | Every tip video links to the exact drill |
| G4 | **In-game Tips list** | The watch-and-practise library |
| G5 | **GoatCounter** (free, no cookies) + `?src=tiktok` tag + a "returning player" ping stored on the device | Measure TikTok visits and regular players |
| G6 | "Join testers" link (Telegram) in-game and in bio | Recruit testers (set up later) |

## 8. Trust and legal

- Bio: "Unofficial practice tool. Not affiliated with TP, LTA or any driving school."
- Tag test-rule captions "unofficial". Cite the TP Class 3A demerit sheet when quoting a penalty.
- No official logos. Never imply a stitched creator endorses the sim.
- Check every tip against the demerit sheet. A private driving instructor reviews batches, starting monthly. Look for one on TikTok who's open to a collab, which also gives an "instructor-checked" credibility hook.

## 9. Costs

| Item | Cost |
|---|---|
| Remotion | Free (individuals / teams ≤3) |
| ffmpeg, whisper.cpp, OpenVoice | Free |
| GoatCounter | Free |
| Music (release videos) | Free royalty-free libraries |
| Instructor review | TBD — aim for collab/exposure first |

## 10. First batch

**Tips, hardest courses first:**
1. Slope
2. Crank course
3. S-course
4. Parallel parking
5. Vertical parking
6. Directional change

**Release #1:** 2026-12-01 update. Penalties now follow the official Class 3A sheet, the practice (penalties off) mode, stronger automatic creep, and the steering wheel in driver view.

## 11. Build order

| Phase | Deliverable | Done when |
|---|---|---|
| 1. Foundations | `playbook.md` research; `tips-library.csv` with the 6 tips; `references.csv` seeded with your links | Files filled, tips checked against the demerit sheet |
| 2. Game hooks | G3 deep links, G4 Tips list, G5 analytics | A tip link opens the right drill; visits show in GoatCounter |
| 3. Capture | G1 Record clip + G2 event log | One slope run exports MP4 + event log |
| 4. Scripting agent | `content-pipeline` skill → weekly cue sheets | 3 cue sheets you approve without rewriting |
| 5. Renderer | Remotion `Tip` + `Release` templates, voice pitch step, whisper captions | Tip #1 and Release #1 rendered and posted |
| 6. Scale | Stitch workflow, OpenVoice backup, Telegram testers, instructor review, 5 posts/week | Steady weekly batch for 4 weeks |

## 12. Skills map

Installed skills the pipeline calls at each stage. The pipeline skill (`content-pipeline`) runs them in order. Each stage's output is a file in `content/`.

| Stage | Skill(s) | What it does for us |
|---|---|---|
| **Setup (once)** | `brand-profile`, `audience-research`, `content-pillars`, `goals-and-kpis` | Brand file, learner persona, pillars (tips / releases / building-the-sim), KPI targets |
| | `profile-optimization`, `link-in-bio-and-traffic` | Bio with disclaimer, link to the sim with `?src=tiktok` |
| **Research** | `viral-reverse-engineering` | Breaks down each reference video → `references.csv` |
| | `competitor-analysis` | Other SG driving-tip accounts: what they post, gaps we can own |
| | `tiktok-growth`, `social-seo`, `hashtag-strategy` | What learners search for, keywords to say out loud, 3–5 hashtags |
| | `content-research-and-sourcing` | Fact-checks stats and penalty claims before scripting |
| **Plan** | `idea-generation-and-ideation`, `content-calendar`, `batch-content-plan` | Idea backlog → weekly batch of 3 posts |
| | `trend-jacking` | Fits a trending sound or format to a tip when one fits |
| **Script** | `educational-content-and-how-to` | One-tip-per-video lesson structure |
| | `hook-writer` | 3 hook options per video |
| | `short-form-video-script`, `tiktok-script` | Full cue sheet (what to say, when) |
| | `scripting-and-storyboarding` | Shot list: sim clip vs hand-cam per beat |
| | `campaign-and-launch-planning` | Bigger releases only (tease → launch → follow-up) |
| **Produce** | `reel-export` | Base ffmpeg recipe for 1080x1920 (we add audio and captions to it) |
| | `motion-effects`, `title-sequence-3d`, `milestone-reveal`, `animated-chart` | Title cards, penalty-number reveals, "1k followers" moments |
| | `design-and-templates` | Brand kit: colours, fonts, end card from the game |
| | `captions-and-clipping`, `ai-music-and-sound` | Caption style rules; safe licensed music for release videos |
| **Publish** | `caption-writer`, `tiktok-video-publishing`, `platform-specs-and-validation` | Post caption, settings, pre-upload checks |
| | `cross-platform-repurposing`, `instagram-reels-publishing`, `youtube-shorts` | Phase 6: same video adapted to Reels and Shorts |
| **Engage** | `reply-and-comment-writer`, `community-management` | Reply drafts; testers group later |
| | `collabs-and-cross-promotion` | Instructor collab outreach |
| **Learn** | `analytics-and-reporting`, `experimentation-and-ab-testing`, `content-recycling` | Weekly read of TikTok Studio + GoatCounter; one test at a time; repost winners |

**Optional:** `tiktok-photo-mode` for swipeable tip carousels. No footage is needed, so it's a cheap fourth post type.

**Not used:** `heygen`, `synthesia`, `veo-3`, `kling`, `luma`, `runway` (AI-generated video; we use real sim footage). `ai-voiceover` (ElevenLabs; we use your own voice). `suno` (music rights unclear). `descript` and `opus-clip` (for long videos). `thumbnail-design` (YouTube). `ugc-and-influencer` (paid creators; not in budget).

**Gap no skill covers:** combining footage, graphics, captions and your voice into one MP4. We build that as the Remotion templates in Phase 5.

## 13. Open tasks (owner: you)

- [ ] Paste your reference video links into `references.csv`
- [ ] Find a private instructor (TikTok first) for tip review
- [ ] Get the official TP Class 3A demerit sheet into `content/sources/`
- [ ] Install Homebrew tools on your Mac (Phase 5)
- [ ] Create the Telegram testers group (Phase 6)
