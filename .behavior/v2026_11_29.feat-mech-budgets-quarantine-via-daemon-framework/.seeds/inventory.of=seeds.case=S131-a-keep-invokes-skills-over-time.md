# S131 — a keep is a trigg since it invokes skills over time

## .said

2026-12-29, on the answer that a keep is a trigg because a call starts it:

> keeps can invoke skills over time too;

## .settled

- a keep's live process may invoke skills for as long as it is up, as a hook does per brain event, a cron per tick,
  and a sock per event. that is why it is a trigg
- each skill it invokes through `rhx` is a run of its own, with its own budget and strikes; the keep pays for its own
  process alone

- 2026-12-29, on advice that such a keep should leave `iron.disk.size` off, since the cap confines each run it starts:
  > except this is up to their discretion

  so the effect is documented, and the choice is the author's

## .landed

| what | where |
|---|---|
| the reason a keep is a trigg | `domain.terms/term=mech.trigg._`, both files |
| what a keep pays for, and what the skills it invokes pay for | the keep catalog, `.the rules`; the mech catalog, `.how they interact` |
