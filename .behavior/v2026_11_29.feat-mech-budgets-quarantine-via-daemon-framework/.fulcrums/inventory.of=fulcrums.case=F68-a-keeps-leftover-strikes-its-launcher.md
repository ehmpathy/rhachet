# F68 — a keep's leftover strikes its launcher

- **fork**: the blind review found an old invariant (a keep never passes its live copies) and another
  (a cost is charged to the mech that ran) at odds on who is struck when a launcher leaves a copy
  past the keep's count. (a) the keep is struck; (b) the launcher is struck, since the leftover
  copy is its own act
- **taken**: (b). the copy past the count is killed, and the run that left it is struck; the keep
  and its live copies are untouched. a keep's copies are the keep line of one `proc.live` cap
- **rework**: clean — the keep line of `i005`, and `i006`
- **confidence**: 80% — two launchers that race to findsert one keep could each blame the other;
  the race waits on criteria
- **where**: `[i005]`, `[i006]`, `[i010]`; F33
- **verdict**: superseded by F87 (2026-12-28): an extra copy never starts, so there is no leftover to
  strike for, and two launchers that race find one copy
