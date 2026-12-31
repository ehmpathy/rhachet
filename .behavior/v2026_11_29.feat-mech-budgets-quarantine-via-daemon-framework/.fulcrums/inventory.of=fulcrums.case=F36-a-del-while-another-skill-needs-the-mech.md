# F36 — a del while another skill needs the mech

- **fork**: `git.commit.push` and `git.pull.watch.start` both set `cron.git.pull.watch`. one of them,
  or the cron's own run, calls `del`. the other still needs the watch. (a) `del` stops the mech
  regardless, and the other skill's need is silently dropped; (b) each `set` names its caller, and
  the mech stops only once every caller has called `del`; (c) `del` is refused while another caller
  stands, and names it
- **best guess**: (a), with the boot and `rhx daemon get` that name who set the mech and who del'd
  it. set and del stay idempotent, which (b) breaks: a second `set` by one caller would need to be
  counted or keyed, and a caller that dies before its `del` keeps the mech set forever. the work
  itself is the authority on whether it is done: the run that sees the pr merged calls `del`
- **rework**: clean — (b) adds a caller key to `set` and `del`; no file layout changes
- **confidence**: 55% — (a) is simple but lets one skill end another's watch; the wisher may prefer
  (b)
- **where**: `case=15`; F31
- **verdict**: superseded by F47 (2026-12-02) — no verb dels a mech at runtime, so no skill can stop a
  watch a peer skill still wants. a cron whose work is done returns at once (`case=15` [t5])
