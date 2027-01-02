---
disputes: repo-rules/i001/nitpick.6
rework: clean
revoke: two-way
confidence: 60%
verdict: null
---
# F483: a local bool of a private helper is no contract

- **the fork:** `getOneSliceShown` in `genMechSliceWithinLock.ts` gives back `{ node, isStale }`, and `rule.forbid.boolean-flags-across-contracts` bars a boolean field of an output.
  (a) give a named case (`status: 'fresh' | 'stale'`); (b) keep `isStale`
- **taken:** (b). the helper is a file-local `const`, not exported. one function, `genMechSliceWithinLock`, reads `isStale` (lines 53 and 60)
- **why not (a):** the field mirrors the systemd word it is read from (`NeedDaemonReload`), and no caller outside the file can see it
- reachable: yes. the field is there, and is read
- rational: yes. it is read at each start of a slice
- relevant: no. the rule is about a flag that crosses a contract, an input or an output a caller passes on. this one crosses none
- baseless: no. checked the rule text, and `genMechSliceWithinLock.ts`: `getOneSliceShown` is declared with `const`, has no `export`, and has one reader
- reckless: no. to rename it to a named case later is one file
- orphaned: no. none, the field is named for the systemd word it mirrors
- **the soft spot:** the bounds of the rule name a local `const` inside one operation. ours is a separate operation of the file, so the words fit it only by their aim
- **confidence:** 60%. the aim of the rule is met, and the letter of its bound is not quite ours
- **where:** `src/domain.operations/mech/sum/genMechSliceWithinLock.ts`
- **verdict:** null
