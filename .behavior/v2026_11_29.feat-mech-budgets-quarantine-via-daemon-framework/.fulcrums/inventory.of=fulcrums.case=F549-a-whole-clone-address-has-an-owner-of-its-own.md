---
disputes: repo-rules/i005/nitpick.18
rework: clean
revoke: two-way
confidence: 80%
verdict: null
---
# F549: a whole clone address has an owner of its own

- **the fork:** `asCloneAddressHuman` gives a slug, or a short serial, for any clone that can be found. a clone that is gone, and a program that keeps an address, need the whole serial: `asCloneAddressWhole` gives it.
  (a) make the whole form a named case of `asCloneAddressHuman`; (b) keep the two
- **taken:** (b). they answer two questions: what a person reads, and what can still be found later. a short serial is found among the clones that are here, so for one that is gone it finds naught
- **why not (a):** one operation would then say a human's address and the one that is no human's address, by a word that each caller has to choose. each caller here already knows which it needs
- reachable: yes. a failed event of a clone that is gone, and the env of each invocation
- rational: yes. clones end every day
- relevant: no. `rule.require.short-serial-for-unslugged-clones` forbids an address that is composed at a call site. each of the two forms has one owner, and no call site composes either
- baseless: no. checked its two callers, `asMechSockForCloneFlag.ts` and `execMechInvocation.ts`, and that `getOneCloneByRef` finds no short serial of a clone that is gone
- reckless: no. to join them later is a change of two call sites
- orphaned: no. none, each form has its owner and its test
- **confidence:** 80%. the reviewer grades it a nitpick, and says the case is distinct on purpose
- **where:** `src/domain.operations/clone/asCloneAddressWhole.ts`, `src/domain.operations/clone/asCloneAddressHuman.ts`
- **verdict:** null
