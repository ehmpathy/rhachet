# g005 — the run ledger record shape

## .promise

`rhx roles mech ledger --output json` emits one json object per run ledger record (`[i015]`), with at least:
`skill`, `trigg`, `invoke`, `clone`, `event` (`ran` · `refused` · `quarantined` · `skipped`), `at`, `cpu`, `wall`,
`ram`, `depth`, `spread` (how long the run was slowed, per rate key), `struck`, `key`, `value`, `actor`, `tree`.

the first four say what ran, on what, by which entry, and for whom:

```json
{
  "skill": "skill://repo=ehmpathy/role=mechanic/skill=git.repo.bundle",
  "trigg": "cron://PT1H",
  "invoke": "rhx git.repo.bundle",
  "clone": null
}
```

- `skill` is the skill's address, and `trigg` the address of what ran it. a direct call says `"trigg": "call"`
- `invoke` is the call of the entry that ran it, so two entries on one stream are told apart
- `refused` is a gate that turned a run away; `skipped` a cron tick while the last run lives; `quarantined` the write of
  a quarantine marker alone
- `clone` is null where a human called, or no clone was near
- a run on a box with no delegated cgroup says `unwatched`
- a field may be added in a minor; none is renamed or removed outside a major

## .exclusions

- the path and file layout of the run ledger; read it through the verb
- how long records are kept

## .proof

an acceptance test that runs one skill on each kind of trigg, and by a direct call, and parses each record against
the field list
