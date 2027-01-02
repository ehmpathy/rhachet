# brief: define.mech-ledger

- **path**: `briefs/behavior/domain=roles.mech/define.mech-ledger.md`
- **teaches**:
  - every run and every refusal appends one record, under or over its budget, and under no budget at all
  - one stream per git common dir, `<git common dir>/rhachet/ledger/<date>.jsonl`
  - the record shape: the `skill` address, the `trigg` address (or `call`), the `invoke`, the `tree`, the `clone` (null where a
    human called), each key's value, the outcome, and the times
  - the words for a run that never started: `refused` where a gate turns it away, `skipped` for a cron tick while the
    last run lives, `quarantined` for the marker write alone. a run that started is `ran`, a cancelled one too, with its
    `exit` (124), `struck`, `key`, and `value`
  - `watch` says how a run was watched: `watched`, `unwatched`, or `lost`
- **draws from**: invariant i013; guarantee g005
- **status**: owed.now
