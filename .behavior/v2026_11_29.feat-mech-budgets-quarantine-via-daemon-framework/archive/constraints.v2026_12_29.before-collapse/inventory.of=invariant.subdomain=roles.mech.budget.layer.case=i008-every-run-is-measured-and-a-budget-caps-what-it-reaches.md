# i008 — every run is measured, and a budget caps the run it reaches

## .statement

every run that starts through `rhx`, a hook, a cron, or a sock is measured: it writes one run ledger record, so an
author prices a skill from figures. a run has a limit only where someone wrote one: in its role's `mech.yml`, or in the
repo's opt-in `.agent/budget.mech.yml`. rhachet ships no default, and no budget is hidden in it. per key, the value is
the first one set: the entry's own, its skill's, the role's `budget.per.default`, the repo's `budget.per.default`. a key
set in none has no limit. no value passes the lower of the role's and the repo's `budget.per.maximum`.

a run that no budget reaches is never struck, cancelled, or auto-quarantined, and a process it leaves is not ended. a
quarantine set by hand still applies to it. a run by path from a shell outside any run is not watched; it is the
declared gap (F75).

## .baseline

a skill added today, of a role with no budget at all, runs under no limit. its ledger record shows its cpu, wall, and
ram. the author reads them with `rhx roles mech cost` and writes a budget from the figures.

## .boundary cases

- a named skill that sets only `time.wall`: every other key comes from its role's default, else the repo's, else it has
  no limit
- a role that raised a key above the repo's default, within the repo's maximum: the role's value stands
- a key with a maximum and no default: the maximum is the value
- a hook that sets only `time.wall: 'PT5S'` and invokes a skill that sets `iron.ram.size: 'GiB 2'`: its run has both; a
  call of the skill by hand has only the skill's
- a hook in its older form with `timeout: 'PT5S'`: a run with `time.wall: 'PT5S'`
- a keeper's skill that sets a `time.*` key: the key totals the run alone and ends with it; its `iron.*` keys and
  `proc.depth` cap the run and the kept process together (`[i009]`, `[i012]`)
- a role with no budget of its own: the repo's `budget.per` and `budget.sum`, where the repo's file exists; else no limit
- a repo with no `.agent/budget.mech.yml`: the repo adds no limit. `rhx init` never writes the file
- a role value above the repo's maximum: lowered to it, never refused, since a role cannot know each repo (F20, F93)
- a role with no budgets, after an upgrade: naught changes; its runs go on, measured and unstruck
- a run by path inside another run: under its caller's budget (`[i011]`, F74)
- a box with no delegated cgroup: the run goes on with no limits, its record says `unwatched`, and one stderr line names
  the cause and the fix (`a001`, `a002`)

## .break paths

- a start path (a hook, a cron, a sock, `rhx`) that starts a run and writes no record · a budget hidden in rhachet · an
  init that writes or overwrites the repo's file · a run that no budget reaches, struck or cancelled · a process of such
  a run, ended · a key absent from every layer, read as a limit of zero

## .demo

`case=1` · `case=11` [t3]
