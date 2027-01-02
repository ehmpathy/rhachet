# F306 — the settler is asked by one word per job

- **fork**: the settler's stdin is written by the gate in c and by the dispatcher in bash, and read in typescript. it came to have five jobs, and no contract said its shape. a run that ended clean, and only had to wake a sock, would have been recorded twice
  - (a) a json object: c and bash would each write json by hand
  - (b) one line per job, the first word says which: `run`, `awake`, `ledger`, `kills`, `unwatched`
- **taken**: (b), read by `asMechSettleJobs` into one union. a caller asks for the jobs it needs: a clean run asks for `awake` or `ledger` alone
- **one case list** judges both writers and the reader, as for the other spellings that cross a language. that list is eight now, the flat file and these jobs among them
- **the rung**: constrain
- **rework**: clean · **revoke**: two-way
- **confidence**: 95%
- **where**: blueprint, the shape, contracts 8 and 20, the tests
- **verdict**: best-guessed 2026-12-30, from a peer review
