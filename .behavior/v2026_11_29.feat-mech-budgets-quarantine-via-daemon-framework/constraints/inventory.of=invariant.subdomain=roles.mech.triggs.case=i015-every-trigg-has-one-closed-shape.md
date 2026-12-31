# i015 — every trigg has one closed shape

## .statement

every trigg, of every kind, has the same five keys and no other: `kind`, `source`, `filter`, `invoke`, `budget`. its kind
is `hook`, `cron`, or `sock`. it has no name. what fires it belongs to no role; the entry is its role's, as the file it stands in says (F336). what differs by kind differs inside `source` and
`filter` alone. true in a role's build, in its `mech.yml`, and in a repo's mod. the shape:
`1.vision.domain.object=RoleTrigg.md`.

an entry of another shape is skipped whole and named with its fix; a package's build fails on it.

## .baseline

a sock wants up to 1000 events per invocation. its `source` says `--limit 1000`; the entry has the same keys as the cron beside
it.

## .boundary cases

- a key outside the five (`batch: true`), or one inside `source` or `filter` that its kind does not name: skipped, the
  key named
- `filter` left out on a hook or a sock: skipped, both choices named; on a cron it is refused, since a tick has no kinds
  (F98)
- two entries alike in `source` and `invoke`: the second is skipped; the fix is a wider `filter`
- a mod changes an entry's `budget` alone, never what runs
- `invoke` is one `rhx` call of a skill, as typed in a terminal, never a wider shell line: plain words and quotes are read as typed, `--repo` and `--role` wherever they stand, and a `$`, a pipe, or `&&` is a fault. no shell
  reads it (F244). an entry with no `budget` runs
  under its skill's own
- a role of `repo=.this` declares the same five keys by hand, with no package and no build
- a process a skill leaves alive: `keeper` on the skill, never a trigg
- a hook in its older form, `{ command, timeout, filter? }`: read into the same five keys (`g001`)
- a role from a later rhachet, with a key this one does not know: skipped, and the version that knows it is named

## .break paths

- an unknown key dropped with no word · a kind that grows a key of its own · a mod that changes what a trigg runs

## .demo

owed: one refusal per boundary case
