# F253 — an `rhx` inside a hook with no gate prints no frame

- **fork**: `rhx` prints its frame, `🪨 run solid skill …`, on stdout before the skill runs. the dispatcher reads json only where a hook's output opens with `{`. so a guard that asks or denies by json, in a wider shell line or with its file moved, reads as an allow. F222 took
  away the frame that the dispatcher adds, and not this one
  - (a) the dispatcher cuts a frame off the front of what it reads: a match on our own text, which drifts
  - (b) where `RHACHET_MECH_HOOK` is set, `rhx` prints none
- **taken**: (b), for a skill and an init file alike. a skill that such a run calls prints its own, as ever, since the name goes no further
- **the rung**: eliminate
- **what it costs**: a start hook in a wider shell line no longer has that frame above its words
- **amends**: F222, F246
- **rework**: clean · **revoke**: two-way
- **confidence**: 94%
- **where**: blueprint, contract 8, codepath a; usecase 8
- **verdict**: best-guessed 2026-12-30, from a peer review
