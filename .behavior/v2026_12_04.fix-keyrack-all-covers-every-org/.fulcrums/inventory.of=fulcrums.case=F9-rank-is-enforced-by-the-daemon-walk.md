# F9 — probe rank is enforced by the daemon walk, so the two readers need no rank pick

- **the fork**: a reviewer asks for one operation that picks a grant by its position in the probe list,
  used by `getKeyrackKeyGrant` and `vaultAdapterOsDaemon`, since each runs `keys.find(decideIsKeySlugEqual)`
  and a find takes the first match in daemon order
- **taken**: no. the daemon key cache walks the probe list in rank order and returns the first live
  entry (`daemonKeyStore.ts` `get`), so one ask yields one entry; each reader's `find` runs over that
  one entry and only confirms it answers the asked slug. two unlocked keys at once cannot reach the find
- **rework**: clean — a pure rank pick plus two call sites, no contract change
- **confidence**: 80% — the walk is read in the cache; a future cache that returned many entries
  per ask would need the pick
- **where**: `src/domain.operations/keyrack/daemon/svc/src/domain.objects/daemonKeyStore.ts`,
  `getKeyrackKeyGrant.ts`, `vaultAdapterOsDaemon.ts`
- **verdict**: —
