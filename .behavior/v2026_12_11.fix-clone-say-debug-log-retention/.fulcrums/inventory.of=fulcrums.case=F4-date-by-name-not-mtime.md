# F4 — date a file by its name, not its mtime

- **the fork** — decide a file's age from the `YYYY-MM-DD` in its name, or from its mtime
- **taken** — the name
- **why** — the name is the local day the writer chose (`getCloneSayDebugLogPath`); it is pure,
  testable with no clock or `utimes`, and it also serves as the "is this ours" check. mtime moves
  on a copy, a restore, or a `touch`, and the last append to a day file can land after midnight
  of the next day only if the clock is wrong
- **rework** — clean: one stat per file
- **confidence** — 95%
- **where** — `asCloneSayDebugLogDay`
- **verdict** — open
