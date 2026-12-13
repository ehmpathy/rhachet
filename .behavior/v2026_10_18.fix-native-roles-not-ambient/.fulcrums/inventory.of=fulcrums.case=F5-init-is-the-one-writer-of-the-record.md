# F5: init is the one writer of the tracked repo actor record

- **the fork** — two parties write the repo actor's `actor.json`: init (converge) and every bare enroll
  (`findsertActorOndisk` writes it whole from its input). (a) keep both; (b) init owns it; a bare enroll
  reads it, and writes it only when absent, seeded as init would seed it
- **taken** — (b). a tracked file wants one writer. without it, `rhx enroll claude-code` would rewrite
  `brain` from `claude` to `claude-code` in a tracked file
- **what the first draft got wrong** — it spoke of "another brain" on a mixed team. only `claude` and
  `claude-code` are supported (`getSupportedBrainCommand`), and both run the `claude` binary
- **rework** — clean. one branch in `findsertActorOndisk` for the repo actor
- **confidence** — 85%
- **verdict** — settled by the director, 2026-12-13: an actor the record names is shown in
  `actor list`; concur
