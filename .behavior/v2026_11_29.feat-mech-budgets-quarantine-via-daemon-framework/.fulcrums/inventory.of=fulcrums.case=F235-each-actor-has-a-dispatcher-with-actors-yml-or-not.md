---
disputes: mech-test-intent/i001/blocker.6
confidence: 90%
---
# F235 — each actor has a dispatcher, with an `actors.yml` or not

- **amended by F247**: an actor's rules are changed by the same operation as the repo's, over what that actor has, so an `unread` role keeps its rules there too
- **fork**: in a repo with `.agent/actors.yml`, each actor's hooks go into its settings one by one, and no dispatch manifest is written. all of the hook half of this work lives in the dispatcher: there a guard past its
  budget exits 124, which claude reads as no denial, and no notice is ever printed
  - (a) a second hook path with its own guards, cures, and notices
  - (b) say that budgets on hooks need a repo with no `actors.yml`
  - (c) write a manifest per actor there too, so there is one path
- **taken**: (c)
  - `getAllHooksOfLinkedRolesForClaudeCode` renders the union into its scratch dir as a manifest, and `setActorHookDispatchManifestDerived` narrows that one per actor, as it narrows the repo actor's today. the repo actor
    is narrowed there too. the option `hooksVia: 'brain'` has no caller left, and goes
  - a hook that a person wrote into the repo actor's settings by hand stays there, as today
  - `getLinkedRolesWithHooks` joins a role's `triggs` hooks to its older ones, so both callers get both. a role with `triggs` alone is no longer passed over
  - an actor's role whose package won't load no longer throws in an enroll: its rules in that actor's manifest stay, it is named, and the brain boots (`[i020]`)
- **the rung**: eliminate, of the second hook path
- **how sure that it matters now**: no repo of ehmpathy's has an `actors.yml` today, by a search. rhachet supports the layout, so it must be sound
- **amends**: F138, F142
- **rework**: clean · **revoke**: two-way
- **confidence**: 90%
- **where**: blueprint, codepaths b and f, the enrollment repairs, the file tree; `[i016]`, `[i020]`
- **verdict**: best-guessed 2026-12-30, from a peer review
- reachable: no. `hooksVia` is in no file of `src`, so there is no such option to pass.
- relevant: no. the option went with its last caller, and the selector is always asked for claude code.
- baseless: no. read `src` for `hooksVia` (no hit), and the dispatch wrap's own suites, `genBrainHooksAdapterViaDispatchManifest.integration.test.ts` and `setHookDispatchersViaAdapter.integration.test.ts`.
- reckless: no. the old case asserted an option that has no sense now, and a case is restored by one edit.
- orphaned: no. none, its slot is a fresh case of a brain that refuses one hook of two.
