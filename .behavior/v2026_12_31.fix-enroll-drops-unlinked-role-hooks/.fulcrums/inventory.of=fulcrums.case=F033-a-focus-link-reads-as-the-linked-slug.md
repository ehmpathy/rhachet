---
rework: clean
revoke: two-way
---
# F033 · a focus link reads as the linked slug

- disputes: ergo-contract-snapshots/i003/nitpick.1
- the fork: add a focus-linked case to the acceptance file, or leave it to the reader of the links
- taken: leave it. `getAllLinkedRoleRefs` returns the role of a focus link as the role itself, so `getAllRoleTokensLinked` casts it to the same `repo/role` token as a plain link, and the keep is the keep of the linked case, which acceptance cases 1 and 2 pin. the reviewer calls it logically identical
- reachable: no. the token of a focus link is the token of the plain link
- rational: no
- relevant: no. the wish asks for a hook of an unlinked role to go, and a focus-linked role is linked
- rework: clean, one more case
- revoke: two-way
- confidence: 70%
- orphaned: none
- verdict: null
