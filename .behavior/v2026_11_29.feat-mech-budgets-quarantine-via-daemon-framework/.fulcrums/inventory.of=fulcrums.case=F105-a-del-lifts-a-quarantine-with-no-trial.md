# F105 — a `del` lifts a quarantine, with no trial

- **amended by F198**: a guard that failed lets its own cure pass too, not the `del` alone

- **fork**: how does a mech leave quarantine? (a) a trial first: its fixed test case runs N times, and the marker goes
  only if each run stays under budget; (b) `del` lifts it at once, and its next run is watched like any other
- **taken**: (b), for every kind of mech and every actor:

  ```sh
  rhx roles mech quarantine del \
    --mech rhachet.keyrack.keep.daemon \
    --mode apply
  ```

- **why**: a trial needs a test case per mech, which each role would have to write and keep. the budget is proof enough:
  a mech that still breaches is struck on its next runs, and the third strike quarantines it again
- **best-guessed within it**

  | point | guess | confidence |
  |---|---|---|
  | its strikes | cleared, so it has three again | 90% |
  | with no `--mode apply` | a plan, as every other verb | 95% |
  | a clone that lifts one mech again and again | allowed. the ledger records each lift and who ran it, and boot, stop, and `quarantine get` say how often the mech was lifted | 85% |

- **supersedes**: the trial in F1, F28, F72, and F78, and F78's bare `del` for a human alone
- **rework**: clean — no code carries a trial here
- **confidence**: 95%
- **where**: `[i009]`, `[i016]`, `g003`, `g004`; `case=8`; the yield, `.the verbs`
- **verdict**: ruled 2026-12-29 (S127, S133); the table best-guessed
