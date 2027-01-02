---
rework: clean
revoke: two-way
---

# F410: that a person asked for `--again` or `del` is kept by a dao of its own

- **the fork**: F268 wants a sock's pair told anew once a person asked for it again. where is that word kept
- **taken**: `daoMechSockPairAsk`, one small file per pair, beside the pair's own
- **weighed**: a field in the pair's own file has two writers, the person's verb and the listener, and each would write over the other
- **its limit**: the two verbs must call `setMechSockPairsAsked`. until they do, such a pair is told once and no more
- **confidence**: 85%
- **where**: `src/access/daos/daoMechSockPairAsk/index.ts`, `src/domain.operations/mech/notices/setMechSockPairsAsked.ts`
- **verdict**: null
