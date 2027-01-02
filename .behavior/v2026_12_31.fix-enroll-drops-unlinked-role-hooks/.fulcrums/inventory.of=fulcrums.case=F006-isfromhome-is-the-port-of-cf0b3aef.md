---
rework: clean
revoke: two-way
---
# F006 · the `isFromHome` boolean is the code of cf0b3aef, taken as is

- disputes: mech-decode-friction/i001/blocker.2
- the fork: extract the home and repo path test into a named transformer here, or leave the code of `cf0b3aef` as the wish took it
- taken: leave it. the wish says take #942's change at `cf0b3aef` as it is. the line is that change's own; this pull adds only the `[case5]` test
- reachable: yes. a reader must trace two path checks
- rational: yes, a reader meets it on each edit of the file
- relevant: no. the line is not this change's; it is the peer tree's, and a rename or extract here forks the shape of `rhachet.beav.fix-native-roles-not-ambient`, which the wish forbids
- rework: clean, one extract, in the peer tree
- revoke: two-way
- confidence: 85%
- orphaned: none, the peer tree owns the line and its tests
- verdict: null
