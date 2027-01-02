# F171 — an event that failed is served again, or dropped, by a verb

- **amended by F264 and F265**: a retry that fails is told once more a turn; one whose clone is gone is offered the `del` alone
- **amended by F182 and F187**: both verbs take `--status failed`, for all of them at once; "set aside" is `failed` too

- **fork**: a failed event is told at each stop until it is dealt with. the way out was a pipe, `rhx get sock://… --output echo --exid <exid> |
  <the skill>`. that is a plain call: no one can tell it was a replay, so the clone would be told for 30 days, its fix done or not. and an
  event the skill can never take has no way out at all
  - (a) tell it once, then never again: a review could be lost with one line in a busy terminal
  - (b) two verbs, one to serve it again and one to drop it
- **taken**: (b)

  | verb | does |
  |---|---|
  | `rhx set sock://<source> --exid <exid> --again [--for-clone]` | each run of it that failed or was set aside is `kept` once more, with its tries at 0, and the sock wakes. it runs well → told no more |
  | `rhx del sock://<source> --exid <exid> [--for-clone]` | told no more; who dropped it, and when, is on the event. its status stays, and so does its `exid`, so a redelivery still reads `repeat` |

- **what `del` won't do**: drop an event that still has a run owed. exit 2, and it says so (`[i018]`)
- **`--again` for a clone that is gone**: exit 2; `del` is the way
- **the long forms**: `rhx roles triggs socks event set … --again`, and `… event del`. rhachet now reserves `rhx del`, beside `get` and `set`
- **the pipe stays**, to try a skill by hand on the very same line. it changes no status, and the notice names the two verbs, not the pipe
- **rework**: clean — two verbs on files we have
- **confidence**: 85%. it adds to the wisher's table of verbs, so the wisher is told
- **where**: usecases 10 and 14; `[g007]`; blueprint, contracts 12, 16, 17 and codepath d
- **verdict**: best-guessed 2026-12-30, from a peer review
