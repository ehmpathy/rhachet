# F35: the `/proc` reads are what the product measures, not a crew's read of its box

## .the fork

`rule.forbid.reads-outside-the-repo` names `/proc/loadavg` as a forbidden read. three sites in this pr read
`/proc`: the dispatcher stamps `load1` on each ledger entry, the unit verdict stamps it again, and the
unpriced-process census walks `/proc/<pid>/stat` and `/proc/<pid>/cgroup`.

- **drop them**: no load stamp, no loaded-box excuse, no census
- **keep them**: the rule binds a crew's own reads, not product code that measures the host it runs on

## .taken

keep them. the rule's subject is the crew: it forbids a robot to reach past the repo to learn about the box
before or around its work (`free`, `~/.config`, ambient machine config). its examples are reads a crew makes
by hand. it does not govern what a shipped product reads at runtime, and this product already reads past the
repo by design: keyrack reads `~/.rhachet`, the clone socket lives in `$XDG_RUNTIME_DIR`, the grove arrow
reaches `~/.claude/settings.json`.

the mech ledger exists to measure what a hook costs on the host that runs it. a load stamp is the one fact that
parts a slow hook from a loaded box; the census is the one view of priced work the ledger cannot see. to drop
either removes the feature the wish asks for (#872: strike a hook by what it costs, never by a busy box).

## .what the crew reads

no crew read changed: every test drives the census against a temp `procDir` it writes, and the load stamp
against a fixture ledger. the tests read only inside the repo or its temp dirs.

## .rework

clean: the stamp is one field and one reader, the census one operation; either is a small removal.

## .confidence

70%. the rule text does not name its own scope as crew-only; the reviewer read it as product-wide. the
commander may rule that the rule is product-wide, and then the rule owes an exception entry for the ledger.

## .where

- `bin/hooks.dispatch.sh` (the load stamp)
- `src/domain.operations/mech/setMechUnitRunJudged.ts`
- `src/domain.operations/mech/getAllMechUnpricedProcesses.ts`

## .verdict

open.
