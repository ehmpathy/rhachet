# requirement: a keeper is a skill, and its box needs no line from its author

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

- a skill that leaves a process alive on purpose declares `keeper: { reason }` under `skills:`. it is a keeper, never a
  trigg, and it has one budget
- the skill is written as any shell command is (`npm run dev &`, or `docker compose up -d --wait`), and it exits
- rhachet makes the box (one per keeper, per worktree), caps it before the run starts, and puts each process the run
  leaves inside it. a container needs no `cgroup_parent` line in its compose file: for the length of the run, rhachet
  stands in for docker's socket and names the box as each container is created
- a process that lands outside is named by the keeper's next run, and at the stop, with a warn. it is never refused,
  never struck
- `rhx roles skills keepers get|del` lists each keeper and ends its kept process

## .clamp

owed. proven with no root: `rhx mech.container.probe`, way 2.

## .proof

owed. acceptance tests: a keeper that runs `docker compose up -d --wait` over a compose file with no `cgroup_parent`
leaves a container that is in the keeper's box; a process outside it is named by the keeper's next run and at the stop, unstruck; `get` lists the
keeper and `del` ends its kept process.

## .source

the wisher, 2026-12-29 (seeds S148, S150, S153; S155 for the key and the verb's path), in
`.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`.
