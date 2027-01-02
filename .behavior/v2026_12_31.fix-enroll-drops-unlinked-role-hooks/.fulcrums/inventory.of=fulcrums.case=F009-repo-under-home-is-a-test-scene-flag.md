---
rework: clean
revoke: two-way
---
# F009 · `repoUnderHome?` is a flag of a test scene, not an internal contract

- disputes: arch-hazards-maintenance/i001/nitpick.2, arch-hazards-behavior/i001/nitpick.2
- the fork: make `repoUnderHome` a required boolean of `genScene`, with a `false` at five callers, or leave the flag optional
- taken: leave it. the flag is a switch of a test scene in one file; no caller of prod code ever meets it, and an absent flag means the scene the other five cases share
- reachable: no. a test scene is not a contract a second module calls
- rational: no. an undefined here cannot travel up a call stack; the scene reads it once
- relevant: no. the undefined-inputs rule guards an internal contract of the product, where a forgotten input travels; the same rule names only `(input, context)` procedures
- rework: clean, five edits
- revoke: two-way
- confidence: 80%
- orphaned: none
- verdict: null
