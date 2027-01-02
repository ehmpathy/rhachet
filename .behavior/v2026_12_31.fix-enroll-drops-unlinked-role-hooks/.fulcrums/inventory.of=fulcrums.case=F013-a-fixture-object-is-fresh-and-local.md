---
rework: clean
revoke: two-way
---
# F013 · a fixture object of the acceptance test is fresh and local

- disputes: arch-hazards-behavior/i002/nitpick.3
- the fork: build each fixture with spreads, or set a key on the parsed object
- taken: set the key. each helper parses one file into a new object, sets a hook event, writes it, and drops the object; no other reader meets it, as the review grants
- reachable: no. no shared reference is mutated
- rational: no
- relevant: no. the immutable rule guards a value that travels; this object lives in one helper
- rework: clean
- revoke: two-way
- confidence: 80%
- orphaned: none
- verdict: null
