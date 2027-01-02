# F182 — a run of many events says naught of any one

- **amended by F234**: an ask to try again starts a wake's list of tried events over
- **amended by F202**: they go on in tenths, never each alone at once
- **amended by**: F209, where every tenth fails the split stops, and each event spends one try

- **fork**: a run of 1,000 events exits 2 for one bad line. by F131, exit 2 is `failed`, with no retry: all 1,000
  - (a) as it is
  - (b) `failed`, a try, and a strike come only from a run of one event. a run of many that ends any way but 0 marks each of its events to run alone,
    spends no try, and strikes no one; the same wake then goes on with them, one by one
- **taken**: (b)
- **the rung**: reuse. F99 had it for a run that is cancelled; this is the same rule for each bad end
- **what it costs**: a skill may see a good event twice, as after any retry. and a limit that is always too large for its budget costs one run more per
  wake; `cost` shows it
- **many that fail at once** are real: a locked credential is exit 2 for each. so
  - a stop has one line per sock and skill, with how many, the latest one's why, and up to three by `exid`
  - `--status failed` in place of `--exid <exid>`, on both verbs of F171, takes every failed event of that recipient at once. `rhx get sock://…` takes the
    same flag, to list them
- **rework**: clean · **revoke**: one-way once released, for the flag
- **confidence**: 92% for the rule, 85% for the flag
- **where**: blueprint, contracts 12, 16, and codepath d; usecases 10 and 14; `[i008]`, `[i018]`, `[g007]`; F99, F131, F171
- **verdict**: best-guessed from a peer review; it stands, ruled by the shepherd of the plan (S196)
