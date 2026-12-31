# F6 — build on `origin/main`

- **fork.** this branch sits at v1.51.1 (`3260f9db`). `origin/main` is v1.55.1 (`05fceb2a`), and the hook dispatcher (`bin/hooks.dispatch.sh`, `src/domain.operations/brains/dispatch/`) exists only there
- **taken.** rebase onto main before execution. the intake's seat is that dispatcher
- **rework.** dirty if skipped: work built on the old hook wire would be torn down
- **confidence.** 95%
- **where.** `1.vision.yield.md` § open questions
- **verdict.** —
