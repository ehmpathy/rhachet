# S148 — a docker testdb is the litmus test of a keep

## .said

2026-12-29, on whether a keep is a trigg:

> keep is a trigg. it doesnt need it. e.g., lets evaluate how rhx keyrack would get marked as a keep. or, better yet, docker testdb. or are you saying we really should just allow skills to label that they 'keep' some process alive? cause all other triggs route to skills anyway? that might be right

on a claim that rhachet could not cap the container:

> if keep doesnt track the detached docker, then whats the point of it being separate? then keep is just a long walltime. i thought the whole point is that it tracked detached processes like docker compose? and that we can constrain the budget of that?

> and yeah i think docker testdb is the litmus test for keep. lets clarify exactly what we do and dont support for that, and how we do or dont support it

## .settled

- a keep is worth a word only if it tracks a detached process, and caps it
- a docker testdb is the case any design of a keep must pass

## .landed

| where | what |
|---|---|
| F112 | the probe's facts, and the design they point to |
| `.agent/repo=.this/role=any/skills/mech.container.probe.sh` | the probe |
