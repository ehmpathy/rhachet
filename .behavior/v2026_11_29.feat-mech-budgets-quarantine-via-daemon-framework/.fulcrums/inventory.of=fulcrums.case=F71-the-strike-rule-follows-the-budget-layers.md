# F71 — the strike rule follows the budget layers, and the stricter value wins

- **fork**: `breach.runs` and `breach.window` (default 3 in 1h) set when a mech is quarantined, yet
  no layer rule bound them. a role or a mod could set `runs: 1000`, and no quarantine would come.
  (a) fixed at 3 in 1h, never configurable; (b) configurable per layer, the stricter value wins;
  (c) configurable only at the repo
- **taken**: (b). the strike rule follows the budget layers as a key does: per mech, the lowest
  `runs` and the longest `window` of the mech's, role's, and repo's win, and the repo's value is a
  cap no role or mod passes. a role may be stricter than the repo, never looser
- **rework**: clean — `[i003]`, `[i004]`
- **confidence**: 75% — (a) is simpler and matches the wish's "three strikes" word for word; (b)
  keeps that default and lets a role ask for less tolerance
- **where**: `[i003]`, `[i004]`, `[i009]`
- **verdict**: best-guessed 2026-12-10, from the second blind review (C3)
- **superseded** (review A5): no `breach` key exists; three strikes, one rhachet window (F117), no key sets it
