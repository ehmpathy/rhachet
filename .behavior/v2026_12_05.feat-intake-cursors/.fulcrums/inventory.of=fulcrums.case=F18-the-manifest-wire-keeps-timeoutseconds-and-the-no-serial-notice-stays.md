# F18 — the manifest wire keeps `timeoutSeconds`, and the no-serial notice stays

- **fork.** two peer concerns of round i001 on the verification stone
  - the manifest rule carries `timeoutSeconds`, a unit-suffixed time field: (a) rename it to an `IsoDuration` `timeout` on the wire, or (b) keep the wire field and convert once at the intake's own seam
  - a stop with no clone serial prints a fix block on every stop: (a) print it once per seat, or (b) keep it, as the vision asked
- **taken.** (b) for both.
  - the manifest is a bash-read, `\x1f`-split text format that every hook rule of every role shares, and `timeoutSeconds` is that format's own column, written by the extant sync and read by `hooks.dispatch.sh`. a rename is a wire change for all hooks, with a bash reader and every role's synced manifest, and the intake only reads the column; the intake converts to an `IsoDuration` at its first seam (`asCloneExchangeIntakeConsumerOfRule`)
  - the no-serial notice names a seat that is not enrolled, which the `rhx enroll` alias on every `claude` makes rare; the vision case 5 asks for the line, and a once-per-seat stamp would add a file to a seat that has no clone dir to keep it. the notice speaks only where the manifest declares a Stop `intake:` consumer, since the dispatcher suite that predates the intake locks a quiet stop for a manifest with none (a reviewer ran it: 12 failures before the gate, 177 passed after)
- **rework.** dirty for the wire rename (every manifest and the bash reader); clean for the notice (a stamp file)
- **confidence.** 75% for the wire, 70% for the notice
- **where.** `asCloneExchangeIntakeConsumerOfRule.ts`, `bin/hooks.dispatch.sh`, `hooks.dispatch.intake.acceptance.test.ts` [case3]
- **verdict.** open
