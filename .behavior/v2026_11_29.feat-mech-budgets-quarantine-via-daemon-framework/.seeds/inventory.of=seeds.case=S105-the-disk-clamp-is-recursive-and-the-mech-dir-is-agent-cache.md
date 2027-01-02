# S105 — the disk clamp is recursive, and the mech dir is `.agent/.cache`

## .said

2026-12-28:

> this is recursive too right? cause the quarantine ledger needs this clamp itself too; right? lets
> call that out, that this same mech will need to apply to the quarantine ledger (and any other
> ledgers rhachet core supplies) as well as work for roles who need these constraints too;

> yeah, we already have an .agent/.cache/repo=x/role=y/skill=z/ convention established right? we can
> formalize it with this now.

> [No, it's confined: the kernel refuses any write outside its directory] ; how would we be able to
> enforce it though? what are options?

## .settled

- the disk clamp applies to rhachet's own ledgers, as it does to a role's mechs
- a mech's dir is `.agent/.cache/repo=<repo>/role=<role>/skill=<skill>/`, made formal in this behavior
- a declared `iron.disk.size` confines writes to that dir; the wisher asked for the options that
  enforce it

## .landed

| what | where |
|---|---|
| rhachet's ledgers are clamped | `[i014]`; F84; q17 |
| the dir | F85, which supersedes F49; `howto.debounce-a-skill`; `case=16` |
| confinement, and its options probed | F80; `a004`; `rhx mech.disk.probe` |
| a run inside a confined run | F86 |
