# F63 — a sock run escalates to its seat, or observes into its feed

- **the split**: the role picks, per sock, whether an event escalates (wake the seat now) or
  observes (append to the seat's feed, read on a pulse). rhachet carries the event either way and
  never picks. rhachet supplies the two wakes: a pulse (a cron) and a stream (a sock, which takes
  the lifecycle streams or any other publisher's stream alike)
- **fork 1, how a run escalates**: (a) the run says one line into the seat's own brain cli
  (`rhx clone say` to the clone the event is for); (b) the run texts the seat over the
  phone; (c) rhachet wakes the seat itself when a declared sock keeps an event
- **taken**: (a). an event for the seat wakes one short run (F121), which reads `RHX_SOCK_FOR` to learn whom it serves,
  and a say into a clone's own brain cli is admitted and delivered at the next input gap
  (`define.invariant.clone-say-to-self-is-await-clamped-never-refused`,
  `define.invariant.clone-say-delivery`); the choice stays in the role's skill (75%)
- **fork 2, the feed's home**: a file the role owns, at a path its role picks (F49); one entry per
  line, appended by a sock run; the review cron keeps its own mark (80%)
- **fork 3, is the review a poll?** no: the seat chose a cadence of attention, so the time is the
  point. a tick that finds no new entry exits at once and wakes no one. a batch on each sock cut by
  age would wake once per sock; the review gives one digest across every observed source (80%)
- **rework**: clean — no caller is built
- **confidence**: 75%
- **where**: `1.vision.experience.case=17.a-directors-day.md`; the cells `day.*`; axes N, O
- **verdict**: open
