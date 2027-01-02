---
rework: clean
revoke: two-way
---
# F034 · the json run is proven by absence on stdout

- disputes: ergo-snapshot-visual-blemishes/i003/nitpick.3
- the fork: parse and snap the json document of stdout, or assert that the tree is on stderr and the word is absent from stdout
- taken: assert the absence. the json document of `enroll` is the handoff of the brain cli run, which the extant enroll acceptance suites pin; this change adds no field to it, so the only new fact is that the tree stays off stdout, and the case pins that
- reachable: no. the drop prints to stderr alone
- rational: no
- relevant: no
- rework: clean
- revoke: two-way
- confidence: 70%
- orphaned: none
- verdict: null
