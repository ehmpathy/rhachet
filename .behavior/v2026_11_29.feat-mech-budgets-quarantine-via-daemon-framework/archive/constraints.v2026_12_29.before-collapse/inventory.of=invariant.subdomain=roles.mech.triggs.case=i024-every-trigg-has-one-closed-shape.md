# i024 — every trigg has one closed shape

## .statement

every trigg, of every kind, has the same five keys and no other: `kind`, `source`, `filter`, `invoke`, `budget`.
a trigg has no name and belongs to no role. its kind is `hook`, `cron`, or `sock`. two entries alike in `source` and
`invoke` are one entry with a wider `filter`. a key belongs to all three kinds or to none. what differs by kind
differs inside `source` and `filter` alone. the same is true in a role's build, in its `mech.yml`, and in a repo's mod of it. the shape:
`1.vision.domain.object=RoleTrigg.md`.

## .baseline

- the sock `quarantine.hits.triage` wants up to 1000 events per run. its `source` says `--limit 1000`; the entry
  has the same keys as the cron beside it
- the skill `dev.server` must say why it leaves a process alive. it says so in `keep.reason` on the skill, never in a
  trigg: a keeper is a skill, and there is no fourth kind of trigg

## .boundary cases

- a key outside the five (`batch: true`): refused where authored, with the five listed and the key named. a role's
  build fails on it; in a `repo=.this` role, `rhx init` skips that entry, exits 0, and the stop names it
- a `reason` beside the `budget`, not inside it: refused the same way, and the fix says to move it in (F106)
- a key inside `source` or `filter` that its kind does not name (`every` on a cron): refused the same way
- `filter` left out on a hook or a sock: refused, both choices named (F98)
- `filter` on a cron: refused; it has no kinds to pick from
- a `keep://` source, or a trigg of kind `keep`: refused, with the fix to put `keep` on the skill
- a `proc.width` in an entry's `budget`: refused where authored; it is the skill's (`[i011]`)
- `filter: null` on a hook: every call of its event, as on a sock it is every event
- `budget` left out: read as `null`
- two entries alike in `source` and `invoke`: the second is refused where authored; the fix is a wider `filter`
- a mod that names a key other than `source`, `invoke`, and `budget`: not applied, and the stop names it. `source` and
  `invoke` find the entry; a mod changes its `budget` alone, never what runs
- a hook in its older form, `{ command, timeout, filter? }`: read into the same five keys (`g001`); it is cancelled at
  its `timeout`, and never quarantined until its role moves it to an `rhx` call
- a role published by a later rhachet, with a key this one does not know: refused, with the version that
  knows it named; never read with the key dropped

## .break paths

- a key read by one kind and passed over in silence by the rest · an unknown key dropped with no word · a kind that
  grows a key of its own, and a peer kind that grows the same key under another name · a mod that changes
  what a consumer's trigg runs

## .demo

owed: one refusal per boundary case
