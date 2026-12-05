# F1 — the intake lives per clone

- **fork.** the wish names `.agent/.actors/<actor>/.intake/<day>.jsonl` and also says "one human intake per clone"
  - (a) the actor dir: one intake that every clone of the actor shares
  - (b) the clone dir: `clones/serial=<uuid>/.intake/`
- **taken.** (b). the human talks to one clone, and the intake derives from that clone's transcript
  - by `rule.forbid.per-clone-config`, a run-derived artifact belongs in the clone dir
  - a shared actor intake would mix two clones' humans into one stream
- **rework.** clean: the path is one constant in the capture and the cli
- **confidence.** 70%. the wish's path is explicit, and nheuron's seats held one clone per actor, so the two shapes never differed there
- **where.** `1.vision.yield.md` § the intake entry
- **verdict.** ruled 2026-12-05 by the wisher: per clone. a transcript is one per clone, so the intake is too. it was no real fork: the per-clone reading followed from the transcript's grain, and the actor path in the wish was shorthand
