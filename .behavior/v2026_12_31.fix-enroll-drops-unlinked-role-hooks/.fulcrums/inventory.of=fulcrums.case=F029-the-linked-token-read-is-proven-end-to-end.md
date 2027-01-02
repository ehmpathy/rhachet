---
rework: clean
revoke: two-way
---
# F029 · the linked token read is proven end to end

- disputes: mech-external-contracts/i001/nitpick.2; ergo-acceptance-journey-coverage/i001/nitpick.2
- the fork: add a unit test of `getAllRoleTokensLinked`, or leave it proven by the acceptance cases
- taken: leave it. the function is one call of `getAllLinkedRoleRefs`, which has its own tests, plus one template string. the pinned `repo/role` token is proven end to end by acceptance cases 1, 2, 4 and 5, which drop a hook of an unlinked role and keep the hook of a linked one
- reachable: no. a break of the token shows at once in those cases
- rational: no
- relevant: no
- rework: clean
- revoke: two-way
- confidence: 75%
- orphaned: none
- verdict: null
