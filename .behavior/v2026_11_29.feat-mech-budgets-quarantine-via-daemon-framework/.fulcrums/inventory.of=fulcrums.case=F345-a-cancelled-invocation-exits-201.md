---
rework: clean
revoke: two-way
---

# F345 — a cancelled invocation exits 201

- **fork**: which code does an invocation exit with where rhachet stopped it? (a) 124, as `timeout(1)` has it; (b) 2, as any constraint; (c) a code of our own
- **taken**: (c), `201`. it began, and was stopped: at a key of its own, by a full sum, or in its keeper's box
  - `2` stays for one that was refused, so naught of it ran
  - one code for every key: the message and the record name which
  - `124` stays for a hook whose own declared timeout ran out, as today: that is no budget, and strikes no one
- **why**
  - a skill that calls `timeout` exits 124 itself, so one number had two senses
  - 124 reads as time, and a breach of ram or of depth is none
  - with `2` for both, an invoker can't tell "naught ran, try again" from "it ran in part"
- **why 201**: an exit code is one byte, so no 4xx fits. 126 and up to 192 are the shell's own and the signals', and 200 to 254 are no one's
- **what it costs**: no outside tool knows 201. and a skill may exit 201 by itself, as it may 2, so what tells for sure is still the outcome in words (F167)
- **best-guessed**: the 124 of a hook's timeout; and the dispatcher's own exit where a hook that is no guard was stopped, the first one's: 201 cancelled, 124 timed out, 1 refused or `lost`
- **amends**: F167, by the number alone. fulcrums before this one keep 124
- **confidence**: 95%, ruled; the line above best-guessed
- **where**: blueprint, the contracts' preamble and contract 8; `g002`; the vision, its cases, both criteria
- **verdict**: ruled 2026-12-30
