# S167 — a boolean that restates a word is a smell

## .said

2026-12-30, on a field `awaitsRoom: boolean` beside an event's `why`:

> random boolean feels like a codesmell, no?

## .settled

- an event's `why` says by itself whether it waits for room, so no flag beside it does
- where two facts share a word, each gets a word of its own, never a boolean to tell them apart

## .landed

- `awaitsRoom` is gone: a run cut short by a sum reads `role-spent` or `repo-spent`, one that found no place `role-full` or `repo-full`, and `isSockWhyRoom` is the list of those that wait for room (F301)
- `hadMost: boolean | null` is gone too: `spentBy: 'self' | 'peers'`, on the one member of `MechRunOutcome` that has it (F206)
