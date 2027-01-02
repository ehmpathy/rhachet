# S13 — cgroups, and `rhx init` writes the repo's `.agent/mech.yml`

## .said

hell yeha; do the probe and catch the invariants and assumptions and gaurantees

and yes, cgroups

no default; rhx init should just always boot a .agent/mech.yml with what we think the default should be

which rhx upgrade already always triggers

## .settled

- each mech run is watched through cgroup v2, not a bash `/proc` loop
- rhachet carries no hidden default budget. `rhx init` writes a `.agent/mech.yml` into each repo,
  with the values rhachet proposes, so the default is a file the repo can read and edit. `rhx
  upgrade` always runs `rhx init`, so every repo gets the file
- the invariants, assumptions, and guarantees are itemized

## .landed

| where | what |
|---|---|
| `.agent/repo=.this/role=any/skills/mech.cgroup.probe.sh` | the probe and its two runs |
| `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech/inventory.of=assumption._.md` | the assumptions |
| `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech/inventory.of=guarantee._.md` | the guarantees |
| `.fulcrums/` | F21, F22, F23 |
