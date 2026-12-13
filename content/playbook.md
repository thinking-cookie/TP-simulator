# TikTok Playbook — TP Circuit Trainer

What the scripting agent and you follow for every video. Research date: 2026-12-01.
Sources are at the bottom. Most are marketing blogs, so treat the numbers as rough guides, not rules.

## 1. What TikTok rewards

In rough order of weight, according to the sources:

1. **Watch time and completion.** The share of viewers who watch to the end. The strongest signal, especially in the first seconds.
2. **Replays.** People rewatching. Short, dense videos and loops help.
3. **Shares, then saves, then comments, then likes.** A tip people save "for before my test" counts more than a like.

**What this means for us:** short, one idea, no intro, and a tip worth saving.

## 2. The video formula (every tip)

| Time | Beat | Rule |
|---|---|---|
| 0–2s | **Hook** | State the cost or the mistake. No logo, no "hi guys". Same words on screen as spoken. |
| 2–5s | **Why it matters** | The demerit points or fail it causes. Cite the sheet. |
| 5–25s | **The fix** | 2–3 steps max, each shown in the sim or on hand-cam. |
| last 3s | **Practise it** | "Try the [course] drill — link in bio." End card with the drill name. |

- Length: **20–35s for tips, 15–25s for release updates.** Sources disagree on ideal length, so we start short and test longer (45–60s) once we have data.
- **One idea per video.** A second idea is a second video.
- **Say the keywords out loud early**, e.g. "slope", "TP test", "crank course". TikTok search reads speech and on-screen text.
- **Loop-friendly ending:** the last frame can flow back into the first shot.

## 3. Hook bank

Patterns that suit our audience. Fill in with real facts only.

| Pattern | Example |
|---|---|
| Cost of the mistake | "Roll back 1 metre on the slope and your test is over." |
| Number shock | "Touch the kerb once: 10 points. Fail at 18." |
| Common mistake | "Turn too early in the crank and you hit the kerb: 10 points. Turn here instead." |
| Before your test | "Watch this before your TP test if you hate parallel parking." |
| Pass-rate stakes | "Only about 4 in 10 pass Class 3 the first time." (verify the latest SPF figure before using) |
| Returning driver | "Haven't driven in 5 years? Start with this." |
| Release | "You asked, we fixed it: [change] — try it now." |

## 4. On-screen text and captions

- Big, centred, word-by-word captions. Most people watch with sound off.
- The hook is on screen in the first frame, at most 6–8 words.
- Use the game's colours and fonts so viewers recognise the sim.
- **Safe zone:** TikTok doesn't publish fixed pixel values, and third-party guides disagree. We use a conservative zone. Keep text between y360 and y1420 on 1080x1920, and nothing in the bottom 500px or right 120px. Check against TikTok's own safe-zone templates when available.

## 5. Specs

| Item | Value |
|---|---|
| Size | 1080x1920, 9:16 |
| Codec | H.264, AAC audio, `+faststart` |
| Frame rate | 30fps |
| Caption (post text) | Under ~100 characters before "See more", hook first |
| Hashtags | 3–5. Mix topic (driving test) and local (Singapore). Validate each by searching it in TikTok first. |

## 6. Audience: what they struggle with

Singapore learners (Class 3 / 3A) and returning drivers.

- **Stakes are high.** Pass rates for Class 3 / 3A have been falling since 2021. One report gives 37.4% for Class 3 in 2025 (verify on SPF's page). The test fee rose from $33 to $40 in March 2026. A failed test costs money and weeks of waiting.
- **Little circuit time.** Lessons are paid by the hour and the circuit is only open in booked slots. Most learners memorise the circuit from YouTube. They watch, but they don't practise.
- **Common fail points named by guides:** mounting the kerb, missing mirror and blind-spot checks, beating a red light, going over time on manoeuvres.
- **Returning drivers** worry about basics: signalling habits, blind spots, parking, road rules at junctions and zebra crossings.

**Our angle:** "Watch the tip, then practise it for free in your browser before your next lesson."

## 7. Fact rules (non-negotiable)

1. Every penalty claim matches the source of truth. Until the official TP sheet is in `content/sources/`, that's the README demerit table, and the tip is marked `verify`.
2. Tag test-rule videos "unofficial practice tool".
3. No official TP or LTA logos. Never imply endorsement by a stitched creator or school.
4. Simulator-only values are labelled as such, e.g. "stalling: +4 (simulator value)".
5. An instructor reviews tips in batches before they're marked `reviewed`.

## 8. Stitches

- Only on videos where the creator has stitching on. Credit them in the caption.
- Use the first 3–5s of their clip (the proven hook), then cut to "here's how to practise it" in the sim.
- Pick videos with views well above that creator's usual, as proof the topic works.
- Never download and repost their footage. Recreate instead.

## 9. Weekly check (once posting starts)

| Metric | Where | Why |
|---|---|---|
| Average watch time and % watched in full | TikTok Studio | Is the hook and length working? |
| Shares and saves per 1,000 views | TikTok Studio | Is the tip worth keeping? |
| Profile views → link clicks | TikTok Studio | Does the end card drive visits? |
| Visits `?src=tiktok`, returning players | GoatCounter (Phase 2) | The real goal |

Change one thing at a time: hook style, length, or format. Note it in the tip library.

## 10. Approval checklist (before you upload)

- [ ] Hook in the first 2s, on screen and spoken
- [ ] Penalty numbers match the source of truth
- [ ] "Unofficial" tag where test rules are stated
- [ ] Captions readable and inside the safe zone
- [ ] End card names the drill, and the bio link works
- [ ] Trending sound added in-app (tips only)

## Sources

- [Hootsuite — TikTok algorithm](https://blog.hootsuite.com/tiktok-algorithm/)
- [Sendible — How the TikTok algorithm works](https://www.sendible.com/insights/how-does-tiktok-algorithm-work)
- [Sprout Social — TikTok algorithm](https://sproutsocial.com/insights/tiktok-algorithm/)
- [Toptal — More followers on TikTok](https://www.toptal.com/creator/post/how-to-get-more-followers-on-tiktok)
- [Dash Social — TikTok algorithm](https://www.dashsocial.com/blog/tiktok-algorithm)
- [Loomly — TikTok algorithm](https://www.loomly.com/blog/tiktok-algorithm)
- [ManyPixels — TikTok specs and safe zones](https://www.manypixels.co/blog/social-media-design/tiktok-ad-specs)
- [Quso — TikTok dimensions 2026](https://quso.ai/blog/tiktok-dimensions)
- [Sked Social — TikTok video size guide](https://skedsocial.com/blog/tiktok-video-size-guide)
- [The Independent SG — Pass rates decline again](https://theindependent.sg/singapore-driving-test-pass-rates-decline-again-nearly-100-000-people-took-the-tests-last-year)
- [MHA — Declining passing rates for Classes 3 and 3A](https://www.mha.gov.sg/media-room/newsroom/declining-passing-rates-for-classes-3-and-3a-driving-tests-and-maintaining-driving-competency-standards/)
- [SPF — Waiting times and passing rates](https://www.police.gov.sg/Knowledge-Hub/Traffic/Traffic-Matters/Waiting-Time-and-Passing-Rates-of-Theory-and-Practical-Tests)
- [SPF — Revised test fees, March 2026](https://www.police.gov.sg/media-hub/news/2026/03/20260313_revised_test_fees_and_mandatory_road_assessment_for_class_3c_3ca_license)
- [Budget Direct — 10 tips for the practical driving test](https://www.budgetdirect.com.sg/car-insurance/articles/10-tips-practical-driving-test)
- [GetGo — Tips to pass the practical driving test](https://getgo.sg/blog/tips-to-pass-practical-driving-test-singapore)

Note: the SPF, MHA and The Independent pages could not be opened from this environment. Figures from them came from search summaries and must be checked before they appear in a video.
