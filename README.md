# TP Circuit Trainer

**Practise the Singapore Traffic Police (TP) driving test circuit in your browser — 10 free drives with an email sign-up, then a plan. No install.**

▶ **[Try it live](https://thinking-cookie.github.io/TP-simulator/)**

[![TikTok](https://img.shields.io/badge/TikTok-@thedesignessentials__-000000?logo=tiktok&logoColor=white)](https://www.tiktok.com/@thedesignessentials_)  
**Like it? Follow, like and share on TikTok to help more learners find it.**

![Top-down view of the practice circuit with live demerit scoring](screenshots/top-view.png)

---

## The problem

Learner drivers in Singapore get limited circuit time. Lessons are paid by the hour, and the circuit is only open during booked slots. Between lessons there is no way to rehearse the course order, the signalling, or the blind-spot checks that cost the most demerit points.

Most learners end up memorising the circuit from YouTube videos — watching, not doing.

## The solution

A browser-based trainer that lets learners **drive** the circuit, not just watch it. It scores them the way an examiner would, so they know which habits to fix before their next lesson.

| What learners practise | How the trainer helps |
|---|---|
| Course order and route | Yellow guide arrow, route brief, minimap |
| Crank course, S-course, slope, directional change, parallel and vertical parking | Each course is a checkpoint that can be replayed on its own |
| Signalling and blind-spot checks | Blue zones before every turn; points added if either is missed |
| Staying within the demerit limit | Live demerit sheet, fail at more than 18 points |
| Automatic or manual | Manual mode has a clutch, biting point and stalling |

## Features

- **3 camera views** — car-up, north-up, and driver's seat with mirrors and a 360° dash camera
- **Day and night mode**
- **Realistic car sounds** — engine, indicator, horn
- **2 maps** — a practice circuit and a circuit modelled on the CDC Ubi layout
- **Checkpoint retry** — jump back to any course and practise it on repeat
- **Road rules on the CDC map** — a signalised junction, a zebra crossing with pedestrians, and STOP lines at the S-course and crank exits
- **Other road users** — three cars on keep-left loops (they signal, queue and stop at red lights) and pedestrians at the zebra. Press `T` to turn them off
- **Test areas marked** — each course is tinted with a numbered name plate, signposts at each entrance, and your target bay and lot highlighted
- **Mistake map** — at the end or on a fail, a map shows a numbered marker where each fault happened
- **Penalties on/off** — practise without scoring, then switch penalties back on for a scored run
- **Beginner guide** (off by default, press `G`) — tells you when to get ready to turn, signal and check, when to brake for a line, and when you are too close, plus parking-sensor beeps when reversing
- **Over-the-shoulder checks** — tap `Q`/`E` for a quick glance, hold to look out of the rear side window
- **3D kerbs** in the driver's seat and mirrors, traced from the same map used for kerb hits
- **Works on desktop and mobile**, single HTML file for the game

## Free drives and plans

- **10 free drives:** sign up with your email and type the 6-digit code we send you. Each start, restart, checkpoint retry or course jump uses one drive. Switching map or gearbox is free until you start driving.
- **Your free drives belong to your email,** so they carry on across your phone and computer.
- **Plans:** after the free drives, buy a plan (1 week, 1 month or 3 months) on the site by card or PayNow, or message us on TikTok. You get a login link with a token that works on up to 2 devices until the plan ends. Buying again with the same email adds the days to the same token.

| Driver's seat | Night mode |
|---|---|
| ![Driver's seat view](screenshots/driver-view.png) | ![Night mode](screenshots/night.png) |

| Traffic light on the CDC map | Beginner guide at the zebra |
|---|---|
| ![Top-down view at the signalised junction](screenshots/cdc-traffic.png) | ![Driver's seat with the beginner guide card](screenshots/beginner-guide.png) |

## Demerit rules used

| Fault | Points |
|---|---|
| Striking a kerb | +10 |
| Turning without checking blind spot | +4 |
| Turning without signalling | +2 |
| Rolling back on the slope, under 1 m (simulator starts counting at 0.5 m) | +2 |
| Rolling back 1 m or more on the slope | Immediate fail |
| Mounting a kerb (above 10 km/h) | Immediate fail |
| Parking over time: parallel more than 5 min, vertical more than 3 min (clock starts when you first reverse near the lot) | Immediate fail |
| More than 18 points | Fail |

Course values follow the TP Class 3A driving test assessment checklist. Press **🎯 Penalties** to switch scoring off for practice: faults still show, but nothing is scored and nothing fails the run.

On the CDC map, road rules add:

| Fault | Points |
|---|---|
| Going on amber when you could stop | +8 |
| Pulling out in front of a car so it brakes hard | +8 |
| Stopping on the zebra crossing | +10 |
| Going on a red light | Immediate fail |
| Not stopping at a STOP line | Immediate fail |
| Not giving way to a pedestrian on the zebra | Immediate fail |
| Hitting another car or a person | Immediate fail |

Road-rule values follow [BTT's published guide](https://www.btt.sg/en/blog/immediate-failures-singapore-practical-driving-test) to the TP marking sheet. The STOP lines and traffic light placement are practice features, not taken from the CDC circuit diagram.

This is a simplified practice tool. Real TP test marking covers more items.

## Product decisions

- **Single HTML file for the game.** The game has no build step and no framework. A small server on Cloudflare only decides who may play (free drives, plans); it never changes how the game works.
- **Try before paying.** 10 free drives with just an email, so learners see what the trainer does before they buy.
- **Scoring over realism.** The physics are simple on purpose. The value is in building the right habits — signal, check, turn — not in a driving simulator.
- **Checkpoint retry.** Learners can replay one weak course without restarting the whole circuit.
- **Practice before scoring.** Penalties can be switched off, so a learner can get the feel of a course first. A run with penalties off never shows a pass.
- **Automatic and manual.** Covers both Class 3A (auto) and Class 3 (manual) learners.
- **Beginner help is opt-in.** The guide and parking beeps are off by default, so learners practise the way the test runs and switch help on only when they need it.
- **Show where, not just what.** The mistake map ties each fault to a spot on the circuit, so learners know which corner to practise next.

## What's next

- [ ] More circuit layouts (other driving centres)
- [ ] Progress tracking across sessions
- [ ] Theory test (FTT/BTT) quiz mode

## Run it locally

- **Just the game:** open `index.html` in any modern browser. Opened as a file it has no drive limit and no sign-in.
- **The full site** (sign-up, free drives, tokens, admin page): `npm ci`, then `npm run dev`. Emails are not sent in dev; the code is shown at `/api/dev/lastmail?email=<your email>`. The admin key is `local-admin`. Buying uses a pretend payment page (no Stripe needed); purchase emails show at `/api/dev/lastmail?kind=purchase&email=<your email>`.

## Credits

- Built by Alvinelyn — Product Manager, Singapore
- Sounds: [Kenney](https://kenney.nl) (CC0)
- Fonts: Barlow Condensed and Atkinson Hyperlegible via Google Fonts

Not affiliated with the Singapore Traffic Police or any driving centre.

## License

[MIT](LICENSE)
