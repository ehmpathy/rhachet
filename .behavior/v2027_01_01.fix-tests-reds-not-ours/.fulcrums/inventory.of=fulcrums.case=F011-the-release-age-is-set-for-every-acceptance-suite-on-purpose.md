---
disputes: arch-hazards-behavior/i003/nitpick.1
confidence: 93%
verdict: null
rework: clean
revoke: two-way
---
# F011: the release age is set for the whole acceptance run, on purpose

## .the fork

- **concede** — scope the age to the upgrade invocations only
- **dispute** — one line before the workers fork is the cure; F004 ruled it

## .taken

dispute. the age must reach each pnpm that an acceptance suite spawns, through the cli of that suite. a per-suite injection repeats the line in each suite that installs, and a new suite that forgets it brings the flake back. the env is set once, before the fork, and `[case0]` pins it.

## .the three tests

- reachable: no. no acceptance suite compares a version to the live `latest`; a search of `blackbox/` for `@latest` finds only installs
- rational: no. the count of such suites is zero
- relevant: yes, in that the setup is global; it is annotated in its one-line comment

## .the rest

- baseless: no. i read `blackbox/` for a live `latest` compare before i wrote this
- reckless: no. a future suite that needs the newest release sets the var to an empty string in its own env; two-way
- orphaned: no. none, the annotation of the blast radius is the comment of the line
