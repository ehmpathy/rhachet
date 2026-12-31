---
rework: clean
revoke: two-way
---

# F362 — a trigg's source has one reader, and its address one form

- **the fork:** the blueprint has a reader of its own for a sock's source, and none for a cron's. it says naught of which addresses are one: `PT60M` and `PT1H` are one period, and would be two entries, two units, and two quarantines
- **taken:**
  1. `asTriggOfSource` reads all three: a hook's address, a cron's command, a sock's command with its `--limit`. it takes the place of `asSockSource`
  2. a cron's address has one form: whole minutes, one unit, the largest that fits. any other is refused, and the one that fits is named: `PT60M` → "write it as `PT1H`"
  3. a sock's name is letters, digits, `.`, `_`, and `-`, and opens with a letter or a digit
  4. a whole skill address is taken at its word, and never looked up. a bare name is, and is refused where two roles have it
- **why:** what two entries are told apart by has to be one text for one fact. to turn `PT60M` into `PT1H` unasked would print an address that no file here has
- **what it costs:** an author who writes `PT60M` is told once, with the text to write
- **confidence:** 94%. some would rather have it cast for them
- **where:** `src/domain.operations/mech/address/`, `mech/triggs/crons/asMechCronPeriod.ts`; the blueprint's tree
- **verdict:** null
