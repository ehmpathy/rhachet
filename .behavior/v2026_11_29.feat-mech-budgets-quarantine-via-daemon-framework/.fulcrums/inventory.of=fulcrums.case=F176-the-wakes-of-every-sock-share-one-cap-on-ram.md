# F176 — the wakes of every sock share one cap on ram

- **superseded by F178**: a wake is the caller of its skill's run, so a shared cap let one sock's burst end another sock's run

- **fork**: each event wakes a process of some 40 MiB, and a sock takes 256 at once. that is near 10 GiB per sock, under no budget, since a wake is
  rhachet's own and no skill
  - (a) as it is
  - (b) fewer connections: a sender past them is closed with no reply, sooner
  - (c) every sock's wakes in one slice, `rhachet-socks.slice`, at `'GiB 2'` for the box, swap shut off
- **taken**: (c)
- **what a sender sees past it**: the wake is ended, so its connection closes with no reply: exit 1, "not known to be kept, send it again". one
  already `kept` stays so, and the next wake serves it
- **what it doesn't cover**: the skill's run, which the gate puts in its own node, under its own budget
- **a cron's wake is not in it**: there is one per timer, and a tick is marked as met before its run
- **rework**: clean — one line in a unit, one drop-in
- **confidence**: 85%. the figure is a guess: some 50 wakes at once
- **where**: blueprint, contracts 13 and 18; `[i014]`'s own reason, that the watch never becomes the leak
- **verdict**: best-guessed 2026-12-30, from a peer review
