# F157 — a hook waits up to 2 s for room, and is never struck for want of it

- **amended by F302**: only runs on that same hook event fill its skill's width, never direct calls
- **amended by F284**: once room comes, the gate starts over from its first check
- **fork**: a brain fires seven tool calls at once, each guarded by one skill whose `proc.width` is `'TASK 2'`. two get in. what
  of the other five?
  - (a) refused at once and struck, as a call is (F66): three strikes, so a sound guard is quarantined by one burst, and every
    later tool call is denied
  - (b) refused at once, unstruck: the guard stays, yet five sound tool calls are denied for want of room
  - (c) each waits its turn, up to a fixed limit; past that it is skipped (a plain hook) or denied (a guard), unstruck
- **taken**: (c), at `'PT2S'`
- **why**
  - no one chose to start a hook: the brain's pace did. F66 left a tick and an event unstruck for that very reason
  - a guard runs for some 100 ms, so a place frees at once, and a burst of seven costs one tool call a fraction of a second
  - the wait costs naught: the gate sleeps on the lock itself, and the kernel wakes it
- **why 2 s**: the settings give claude the slowest hook's timeout plus 5 s, so a wait of 2 s never meets claude's own limit
- **what stays**: a call past `proc.width` is refused at once and struck. a hook that passes its own time, ram, or depth is struck as ever
- **rework**: clean — one step of the gate, one figure
- **confidence**: 85%
- **where**: `[i005]`, `[i008]`, `[i016]`; criteria 8; matrix 2; blueprint, contracts 18 and 20
- **amends**: F66, for hooks alone
- **verdict**: best-guessed 2026-12-30, from a peer review. it amends an approved line, so the wisher is told. F173 says how
  it waits: on every place at once
