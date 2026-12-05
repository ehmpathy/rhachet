# F3 — consumers declare under `hooks.onIntake`

- **fork.**
  - (a) a fifth brain event `hooks.onBrain.onIntake`
  - (b) `hooks.onIntake`, a sibling of `onBrain`
  - (c) repoint `onTalk` itself to the Stop intake
- **taken.** (b). the intake is a rhachet event, not a brain event. a brain supplier maps `onBrain` events to its own events, and it has no event to map this one to
  - (c) would change when every extant `onTalk` hook runs, before the reply versus at the stop. that changes live behavior, which the wish bounds out
- **slug.** each consumer carries an explicit `slug` as its cursor key, so a command edit never resets the cursor
- **rework.** clean: one key name in `Role` and the manifest sync
- **confidence.** 80%
- **where.** `1.vision.yield.md` § the role declaration
- **verdict.** —
