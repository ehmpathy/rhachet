# S32 — budgets hit the mech, never the process under it

## .said

yeah even if the proc under the hood of cron and sock is the same, they should still individually be managed and budgeted right?

isn't it the entrypoint that counts?

e.g., even if the skill findserts a daemon to run some operation and then a sock and a cron each talk to that same daemon, that's still irrelevant. the budgets hit the entrypoints

yeah, long-lived daemons should be a keep. and then what does the declaration of cron and sock do? it just says that these are the allowed entrypoints? how do we enforce that? i.e., we give them the cron system. and we give them a sock via which they can subscribe to external events?

don't crons and socks also reference keeps? not just skills or hooks

## .settled

- a cron and a sock are two mechs, even with one slug and one command; each is set, budgeted, struck,
  and quarantined under its own kind and slug. they are never merged
- a budget hits the mech that ran, for its own run node; never the process it executes, never a keep
  that serves it
- a long-lived daemon is a keep. a cron is rhachet's scheduler; a sock is rhachet's subscription (S34)
- a sock is the subscription; it keeps the outside feed itself (S34)
- any run, of a skill, hook, cron, or sock, may launch a keep its mech names, often as a findsert

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | the daemon framework |
| `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.budget.layer/inventory.of=invariant.case=i006-a-cost-lands-on-the-skill-and-the-trigg-that-ran-it.md` | `i006` |
| `.archive/archive._.md` (the retired `i026`) | `i026` |
| `1.vision.experience.case=15.two-mechs-one-keep.md` | the whole case |
| `.fulcrums/` | F32 superseded; F35, F36 |
| `briefs/mech/catalog.of=mech._.md` | the decomposition and interactions |
