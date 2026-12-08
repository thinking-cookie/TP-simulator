# Changelog

## Unreleased: testers and in-game comments

For testers and the owner only. Learners see no change.

**Tester access**
- The owner can issue a tester token from the owner page: Learner or Tester, and how many days
- A tester plays with no drive limit on up to 5 devices. The side panel says "Tester · until <date>"
- Tester tokens have a "Tester" tag in the owner's token list and can be extended, reset or turned off like any other

**Comments from inside the game**
- Testers get a 💬 Comment button. Press it, tap the spot with the problem (on the road or in the side panel), and describe it. The game waits while you do; Esc or Cancel leaves without sending
- Each comment saves a picture of the driving view with your pin, what you tapped, and the game situation (map, course, settings, speed, faults so far), so you don't have to explain it
- "All comments" lists your comments with their status (Open, Fixed, Won't fix) and the owner's replies. A red number counts new replies until you open them
- The owner page has a Tester comments section: filter by status, open a comment to see its picture and details, set the status and reply

## Unreleased (at the move to tp-simulator.app)

**Notice: the trainer is moving**
- A notice at the top of the side panel tells players the date the trainer moves to its new address, where it will give 10 free drives with an email sign-up, then a plan to keep practising
- It doesn't pause the game and can be closed with ×; once closed it stays closed on that device
- Not shown yet: it appears once the launch date and new address are set

**10 free drives, then a plan** (at the move)
- The trainer moves to its own address. Sign up with your email and type the 6-digit code we send you to get 10 free drives
- Each start, restart, checkpoint retry or course jump uses one free drive. Switching map or gearbox is free until you start driving
- Your free drives belong to your email, so they carry on across your phone and computer
- Typed "gmial.com" or similar? The sign-up page asks "Did you mean gmail.com?" before sending. "Send a new code" can be pressed once a minute
- After the 10 drives, a screen shows the plans (1 week, 1 month, 3 months) and how to buy: message us on TikTok, and you get a login link with a token
- A token works on up to 2 devices until its plan ends; the side panel shows your free drives left or the date your access ends, with a Sign out link
- The "enter your name" box is gone. Feedback and practice stats are sent with an anonymous label instead of a name
- The old address sends you to the new one

## 2026-12-05

**Fix: road disappearing on the slope (driver's seat view)**
- Driving up the slope, the road ahead was drawn as sky. The view tilts up with the car, and the strip of road just above the tilted horizon was skipped. It now shows the slope surface up to the crest
- The slope is no longer see-through: trees, kerbs and road markings past the crest used to show through the slope surface

**Steering readout moved onto the wheel**
- The "Straight / ½ turn left" box now sits inside the steering wheel, under the gauges, so it no longer covers the road through the windscreen

**Steering wheel and pedals (any brand)**
- New 🎮 Wheel button: plug in a wheel and pedals, move each control when asked, and you're set up. Works with Logitech, Thrustmaster, Fanatec, Moza and others, with no brand-specific setup
- Steering and pedals are analogue, so light pressure gives gentle speed. Gears, signals, blind-spot checks and the handbrake can be put on wheel buttons
- Wheel settings: set your centre, a dead zone around the centre, and your wheel's rotation
- Your setup is saved in your browser. The keyboard always keeps working
- If setup has a problem (no wheel found, a control not detected, a button used twice), it tells you which keyboard keys to use instead
- The controls popup has an "I have wheels" button that opens setup

## 2026-12-01

**Report card on the end screen**
- Fail, pass and practice-complete screens now show a checklist: each checked item (signalling, blind spots, kerb, slope, stall, lights, STOP line, pedestrians, giving way, parking time) with ✓ or ✕, fault count and points, plus courses done and the points total
- The mistake map still follows below it
- On wide screens the fail and pass boxes grow with the stage instead of staying 380px wide

**Fix: car steering by itself**
- A key let go while the controls popup was open stayed "held", so the car could steer on its own once you started driving

**Penalties match the TP Class 3A assessment checklist**
- Striking a kerb: +4 → +10
- Turning without signalling: +4 → +2 (circuit value)
- Slope: rolling back under 1 m is +2 (was +6 over 0.5 m); 1 m or more is now an immediate fail
- New: parking time limits. Parallel over 5 min or vertical over 3 min is an immediate fail, with a 1-minute warning. The clock starts the first time you reverse within 8 m of the lot, since the simulator has no course start line.
- Controls popup and Fault rules card updated to the new values

**Penalties on/off toggle**
- 🎯 Penalties button next to Night and Sound; the choice is remembered (`tp-penalties` in localStorage)
- With penalties off, faults are logged at 0 points, immediate fails show "WOULD FAIL" without ending the run, and the parking clock doesn't run
- A run that had penalties off at any point ends as an unscored "Practice run complete"

**Automatic gearbox creep**
- Idle creep in D and R now reaches about 5 km/h in about 2 seconds (was about 3.6 km/h over about 4 seconds). The car still rolls back slowly on the slope without the handbrake.

**Steering wheel in the driver's seat view**
- The wheel was drawn below the edge of the screen. It now sits where a real wheel would, with its rim around the instrument cluster, and turns as you steer.
- A readout above the wheel says how far it is turned in quarter turns ("Straight", "½ turn left", "Full lock right"), with a bar from left lock to right lock and ticks every half turn. Needed because at 2.5 turns lock to lock, one full turn looks the same as straight.

Not included: the real-road Ubi test map and the steering-wheel support, which stay separate.
