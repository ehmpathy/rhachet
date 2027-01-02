# F172 — the ledger says why, how many, and each kill of a box

- **fork**: usecase 10 asks for a record that "names the sock and why", F67 for one that says how many ticks were missed, and `case=19` [t3] for a
  line per kill at night. the record had no place for any of them
- **taken**: two fields and one event

  | added | says | null, or absent, where |
  |---|---|---|
  | `why` | one word of a closed list: `quarantined`, `skill-full`, `too-many`, `last-run-alive`, … | the run began and no one ended it but itself |
  | `missed` | how many ticks one `skipped` record stands for | every other record |
  | `event: struck` | a kill in a keeper's box, which is no run's own; `run` is the kill's name, `struck` is 1 | — |

- a field may be added in a minor (`[g005]`), but the criteria need these from the start
- **rework**: clean
- **confidence**: 95%
- **where**: blueprint, contract 9; `[g005]`, `[i013]`; `case=4`, `case=19`
- **verdict**: best-guessed 2026-12-30, from a peer review
