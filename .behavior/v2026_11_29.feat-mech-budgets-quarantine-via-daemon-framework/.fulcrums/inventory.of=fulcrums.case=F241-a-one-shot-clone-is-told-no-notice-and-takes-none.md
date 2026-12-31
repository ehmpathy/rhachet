# F241 — a one-shot clone is told no notice, and takes none

- **fork**: `rhx enroll claude -p "…"` takes one prompt and gives one answer. a stop that is refused makes claude go on, and that answer is lost. each repo has a stop dispatcher now (F140), so one quarantined skill would empty the answer of each
  reviewer a route's guard asks. and a word that is told once would go to a clone that exits a second later
  - (a) tell it by a `systemMessage`, and refuse naught: the word that is told once is still lost
  - (b) no notice at all, at its boot or its stop
- **taken**: (b). the dispatcher reads `RHACHET_CLONE_LEAF`, which an enroll sets on such a clone today, and starts no `mech notices` there. so naught is refused, and each mark is still there for the next clone that works here
  - what it runs is under budget all the same, and says so: a skill that is cancelled, refused, or quarantined says it on that call's stderr
  - a run of it with no limits leaves no `run-unwatched`, since the one clone it is for will never read it
- **the rung**: eliminate
- **amends**: F140, F165, F238; usecase 14
- **rework**: clean · **revoke**: two-way
- **confidence**: 94%
- **where**: blueprint, contract 16, codepath b
- **verdict**: best-guessed 2026-12-30, from a peer review
