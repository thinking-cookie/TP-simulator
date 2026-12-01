# Changelog

## 2026-12-01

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

Not included: the real-road Ubi test map and the steering-wheel support, which stay separate.
