# F21 — the watch lives in the clone's own process, beside the pty

- **fork.** where the transcript watch runs
  - (a) in the clone's process (`genBrainCliPtyClone`'s host), started at spawn, ended at exit
  - (b) a mech keep per clone that runs a watcher skill
  - (c) a mech sock copy's own process
- **taken.** (a). the clone process already lives exactly as long as the clone, binds the clone's sock copies (mech `[i031]`), and knows its serial and `history/`; a keep adds a process per clone for the same work. the wisher named "that process" (S6)
- **rework.** clean: the watcher is one operation the host starts; a move to a keep changes its caller, not its body
- **confidence.** 90%
- **where.** `1.vision.yield.md` § how it works; `[i010]`, `[i011]`
- **verdict.** answered by S6
