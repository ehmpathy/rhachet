---
rework: clean
revoke: two-way
---

# F367 — what `mech compile` does where the blueprint is silent

- **the fork:** seven small points the blueprint leaves open
- **taken:**
  1. `mech compile` prints each fault and exits 0, and writes naught where there is no `.agent`. a hidden word: people have no need of it
  2. a name under `skills:` with no such skill is `skipped`, as an entry's is; no word is said where this repo's own mod took that skill out
  3. a mod's `mech.yml` whose `boot.yml` won't parse is still placed, where one linked package role has that slug; else it is named, `unread`
  4. a `.this` role dir with a `mech.yml` counts as a role, with no `boot.yml`
  5. the coherence is three operations, not one: the layers, a role's skills under them, and a disk cap with no one under it
  6. the source of truth while git is midway (`gone` → `none`) waits for the phase that reads git
  7. a skill file that is added after its entry is found at the next compile, and no source line watches for it
- **why:** each is the least that keeps the hard rule, that no fault blocks an enrollment, and names what is wrong
- **what it costs:** point 7: an entry written ahead of its skill stays `skipped` till any other source changes, or an init
- **confidence:** 92%
- **where:** `src/contract/cli/invokeMech.ts`, `src/domain.operations/mech/{budget,manifest}/`
- **verdict:** null
