# F117 — a strike window is one hour, or three ticks of the cron where that is longer

- **fork**: an hourly cron cannot reach three strikes in one hour. (a) a key sets the window; (b) one window, the longer
  of one hour and three ticks of the cron, and no key
- **taken**: (b). three strikes quarantine; the window is `PT1H`, or three ticks of the cron where that is longer.
  an hourly cron then has `PT3H`
- **rework**: clean
- **confidence**: 75%
- **where**: `[i003]`, `[i004]`; review A5 and A6; F71
- **supersedes**: F71's `breach` key
- **verdict**: best-guessed 2026-12-29 (S153)
