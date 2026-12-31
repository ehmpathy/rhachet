# g001 — `mech.yml` keys and units are stable

## .promise

a role's `mech.yml` (generated for a published role, written by hand for a role of `repo=.this`), a repo's mod of
it, and the repo's own opt-in `.agent/budget.mech.yml` read the same way in every minor release:

- `budget.sum`, `budget.per.default`, `budget.per.maximum`; `skills:`, a named skill's `budget` and, for a keeper, its
  `keep` with one key, `reason`; `triggs:`, with `hook`, `cron`, and `sock` under it, each a list of entries
- a trigg's five keys, on every one: `kind`, `source`, `filter`, `invoke` (one `rhx` call of a skill), and `budget`
  (optional). a trigg has no name. the shape is closed: any other key is refused, never dropped (`[i024]`)
- `budget.reason`, on any mech: why a key of that budget sits above the default
- a `source`: a hook's address (`hook://brain.onStop`); the command that gets a cron's ticks (`[g006]`), or a sock's events
  (`[g007]`)
- `proc.width` is the skill's, over every trigg and caller: no entry sets it
- a `filter`, on a hook and a sock alone: required, and `null` where every event is wanted. `filter.what` is a
  regex matched whole over what the event names, as `1.vision.domain.object=RoleTrigg.md` lists for each event;
  `filter.when` is a hook's, and `when: before` on `hook://brain.onTool` makes the hook a guard. one left out is
  refused where authored
- each quantity names its unit (`[i022]`)
- a mod names the entry it changes by its `source` and `invoke`, and changes its `budget` alone
- no key allows a call of an os scheduler; a skill's entry carries a `budget` and naught else
- a hook in its older form, `{ command, timeout, filter? }`, still parses; its `timeout` reads as
  `time.wall`, and no `filter` reads as `null`
- the role's file lists every trigg its build declares, each skill that carries a budget or a `keep`, and naught
  else; a mod is sparse, and names only the mechs it changes; the repo's own file names no mech, only
  `budget.sum` and `budget.per` (`[i009]`)
- no key sets the strike count or the strike window; a `breach` key is refused (`[i009]`)
- keys and units, in three groups: `time.wall` · `time.cpu` as `IsoDuration` (totals over a run) ·
  `iron.cpu.rate` in `CORE` · `iron.ram.size` · `iron.disk.size` in a size unit · `iron.disk.rate`,
  writes only, in a size per time (hardware caps, as `IsoQuant` words) · `proc.width` root tasks alive at once ·
  `proc.depth` tasks alive under one root, never under `budget.sum` (both in `TASK`)
- a value's words (`'CORE 2'`, `'MiB 256'`, `'TASK 64'`, `'PT90S'`) parse the same in every minor, and the
  same when rhachet swaps its local `IsoQuant` for the `iso-quant` package
- how layers combine: `[i008]`, `[i010]`

a new budget key may arrive in a minor (an empty `iron` cell filled, once its kernel control is
delegated); a rate in its bare form always spreads a run, never strikes it, whatever key arrives
later; a key never changes its unit family or sense, and is never removed, outside a major.

## .exclusions

- rhachet ships no default value, and `rhx init` never writes `.agent/budget.mech.yml`; a repo's file is its own
- the role's generated file is a build output: its order and layout may change; its content may not
- the text of a skip or a notice that `rhx init` prints

## .proof

an acceptance test per key: a `mech.yml` that sets it, a run past it, the verdict
