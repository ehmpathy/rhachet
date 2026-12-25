# F10 — the pin guards the say channel, not the actor's shared settings

- fork: a `/model` that reaches a sibling clone of the same actor persists into the actor's `settings.of.grove.json` fork (`define.brain-dir-layout-is-one-for-every-actor`). a pinned clone that rereads that file mid-session would drift with no say aimed at it. the guard could also watch or lock that file
- taken: guard the `clone say` channel only. a file lock would write a per-clone rule into per-actor config (`rule.forbid.per-clone-config`), and the probe below shows the live seat does not drift
- measured 2026-12-09, claude 2.1.330, two `--roles -driver` clones of `@hash=2e77f741`:
  - `@:pinprobea` set + pinned to `haiku`; its turn `OK-A1` answered by `claude-haiku-5-5`
  - unpinned `@:pinprobeb` took `/model sonnet`; the shared `settings.of.grove.json` then read `"model": "sonnet"`
  - `@:pinprobea`'s next turn `OK-A2` was still answered by `claude-haiku-5-5`
  - ⇒ a live session does not re-apply the settings file's model mid-session. the vision's research question resolves negative, and no guard widen is owed
- residual: a FRESH spawn of that actor reads the fork's model. the only fresh spawn of a pinned slug is a rebind, which starts unpinned anyway and prints the re-pin command (F6); the re-pin sends `/model`, which sets the model explicitly
- rework: clean; a second guard could later read the pin at a settings write, with no change to the pin file or the verbs
- confidence: 90%; one probe, one claude version
- where: 5.1 execution, the research owed at its head
- verdict: open
