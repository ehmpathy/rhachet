# F74 — a run by path inside another run counts under its caller

- **fork**: `[i005]` said a run started by path is "counted under the same mech (F13)"; `case=11`
  and F13 say it counts under the caller's node. (a) the callee's mech, found by its command line;
  (b) the caller's node, where the kernel already placed it
- **taken**: (b). a child started by path is born in its caller's node, so the kernel counts it
  there with no command-line match; F13 and `case=11` say so
- **rework**: clean — `[i005]` boundary case
- **confidence**: 70% — under (b) a callee's own `proc.live` never sees a by-path run, so a storm of
  by-path calls is capped by the caller's budget only
- **where**: `[i005]`; `case=11`; F13
- **verdict**: best-guessed 2026-12-10, from the second blind review (item 4)
