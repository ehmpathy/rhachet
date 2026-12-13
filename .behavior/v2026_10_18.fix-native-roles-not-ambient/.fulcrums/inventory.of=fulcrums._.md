# inventory.of=fulcrums

| case | title | rework | status | confidence |
|---|---|---|---|---|
| [F1](./inventory.of=fulcrums.case=F1-ambient-set-is-the-tracked-record.md) | the ambient set is the tracked repo actor record | clean | ruled (S1, S2) | 100% |
| [F2](./inventory.of=fulcrums.case=F2-init-converges-never-mints-repo-actor-json.md) | init mints the repo actor record when absent | clean | best-guessed | 90% |
| [F3](./inventory.of=fulcrums.case=F3-budget-gate-carrier-is-ambient.md) | the budget hook is attributed to `role=any` | clean | best-guessed, revised | 90% |
| [F4](./inventory.of=fulcrums.case=F4-a-shadowed-package-slug-stays-ambient.md) | the record holds slugs, so a shadowed package slug stays ambient | clean | best-guessed, revised | 85% |
| [F5](./inventory.of=fulcrums.case=F5-init-is-the-one-writer-of-the-record.md) | init is the one writer of the record | clean | ruled (S4); actor list settled (director, 2026-12-13) | 100% |
| [F6](./inventory.of=fulcrums.case=F6-an-unlinked-recorded-role-refuses-init.md) | a recorded role no longer linked drops, named in the report | clean | ruled (S4) | 100% |
| [F7](./inventory.of=fulcrums.case=F7-legacy-record-keyed-on-the-actors-gitignore.md) | an uncurated record is re-seeded once, keyed on its `rolesCurated` flag | clean | best-guessed, revised | 85% |
| [F8](./inventory.of=fulcrums.case=F8-how-a-this-role-becomes-ambient.md) | `rhx init --roles +/-` records a `.this` role | clean | ruled (S5) | 100% |
| [F9](./inventory.of=fulcrums.case=F9-this-roles-stay-out-of-prepare-rhachet.md) | `.this` roles stay out of `prepare:rhachet` | clean | superseded (S7) — no role list there at all | — |
| [F10](./inventory.of=fulcrums.case=F10-bare-init-always-syncs-hooks-and-keys.md) | a bare `rhx init` always syncs hooks and the keyrack manifest | clean | ruled — agreed | 100% |
| [F11](./inventory.of=fulcrums.case=F11-the-record-keeps-slugs.md) | the record keeps slugs, not `repo/role` refs | clean | best-guessed | 80% |
| [F13](./inventory.of=fulcrums.case=F13-upgrade-converges-the-record.md) | `rhx upgrade` converges the record as init does | clean | ruled (director, 2026-11-02) — best guess (a) holds; pr review may flip | 75% |
| [F14](./inventory.of=fulcrums.case=F14-a-linked-package-role-is-ambient.md) | a linked package role is ambient whether or not recorded | clean | ruled (director, 2026-11-02) — best guess (b) holds; pr review may flip | 75% |
| [F12](./inventory.of=fulcrums.case=F12-a-hand-named-this-role-in-a-legacy-list-drops.md) | a `.this` role hand-named in a `prepare:rhachet` role list drops on seed | clean | ruled (director, 2026-11-02) — drop, named in the report | 95% |
| [F15](./inventory.of=fulcrums.case=F15-a-hook-load-fault-fails-init.md) | a hook load fault fails init, even on a bare init | clean | settled (director, 2026-12-13) | 100% |
| [F16](./inventory.of=fulcrums.case=F16-an-unasked-keys-sync-with-no-org-skips-visibly.md) | an unasked keys sync with no detectable org skips visibly | clean | best-guessed | 75% |
| [F17](./inventory.of=fulcrums.case=F17-extant-shapes-the-change-rides-through-stay.md) | extant shapes this change rides through stay as they are | clean | best-guessed | 80% |
| [F18](./inventory.of=fulcrums.case=F18-a-newer-schema-manifest-is-a-malfunction.md) | an actor manifest from a newer schema stays a MalfunctionError | clean | best-guessed | 75% |
| [F19](./inventory.of=fulcrums.case=F19-a-hand-linked-package-role-is-recorded-by-the-next-init.md) | a package role linked outside init is recorded by the next init | clean | ruled (director, 2026-11-02) — best guess holds; pr review may flip | 80% |
| [F20](./inventory.of=fulcrums.case=F20-review-runs-on-published-rhachet-until-the-rebase.md) | the 5.1 review runs on the published rhachet 1.50.1; `link:.` restored at the done gate | clean | ruled (director, 2026-11-02) — restore met | 90% |
| [F21](./inventory.of=fulcrums.case=F21-run-bun-falls-back-to-jit-when-its-binary-is-absent.md) | `run.bun` falls back to jit when its `.bc` is absent, so the self-linked reviews run on a bun-less host | clean | best-guessed | 85% |
| [F22](./inventory.of=fulcrums.case=F22-a-role-an-exact-list-drops-keeps-its-focus-entry.md) | a role an exact `--roles` list drops keeps its `roles.foci.json` entry | clean | settled (director, 2026-12-13) | 100% |
| [F23](./inventory.of=fulcrums.case=F23-the-legacy-discriminator-stays-the-rolescurated-mark.md) | the uncurated-record test stays the `rolesCurated` flag; no schema bump against an older binary | clean | best-guessed | 75% |
| [F24](./inventory.of=fulcrums.case=F24-structural-refactors-of-the-record-ride-a-followup.md) | ten structural refactors of the record path: four land here, six ride one dedicated pr | clean | landed in part; rest planned | 85% |
| [F25](./inventory.of=fulcrums.case=F25-three-init-feedback-gaps-ride-a-followup.md) | six init feedback gaps (a lens not ambient, a no-op delta, a typo, an ignored record, no commit line, no role names) land in this pr | clean | landed | 90% |
| [F26](./inventory.of=fulcrums.case=F26-r010-ordinals-follow-the-review-order.md) | the r010 concern ordinals follow the review's own order | clean | best-guessed | 65% |
| [F27](./inventory.of=fulcrums.case=F27-a-linked-any-is-ambient-before-the-record-names-it.md) | a linked `.this/any` is ambient before the record names it; the next init records it | clean | best-guessed | 85% |
| [F28](./inventory.of=fulcrums.case=F28-the-record-init-orchestrator-is-proven-by-its-leaves-and-acceptance.md) | the record init orchestrator is proven by its leaves and at acceptance; no dedicated integration suite | clean | best-guessed | 70% |
| [F29](./inventory.of=fulcrums.case=F29-a-slug-both-a-this-dir-and-a-package-provide-is-one-record-entry.md) | a slug that both a `.this` dir and a package provide is one record entry; both boot | dirty | best-guessed | 65% |
| [F30](./inventory.of=fulcrums.case=F30-an-extant-colon-line-in-an-untouched-renderer-stays.md) | an extant colon line in a renderer this branch did not change stays | clean | best-guessed | 85% |
| [F31](./inventory.of=fulcrums.case=F31-the-record-carries-no-pointer-to-its-writer.md) | the record carries no pointer to its writer; the init report and the error name it | clean | best-guessed | 75% |
| [F32](./inventory.of=fulcrums.case=F32-this-box-settings-drift-is-not-the-branch.md) | this box's `settings.of.repo.json` drift is not the branch's; the sync follows the lockfile | clean | best-guessed | 75% |
| [F33](./inventory.of=fulcrums.case=F33-transformer-caselists-stay-data-driven.md) | transformer caselists stay data-driven, with bare `test()` | clean | best-guessed | 80% |
| [F34](./inventory.of=fulcrums.case=F34-r012-flipped-assertions-follow-replaced-contracts.md) | the 22 test edits r012 flags follow contracts this wish replaced | clean | best-guessed | 70% |
| [F35](./inventory.of=fulcrums.case=F35-a-bare-init-shows-usage-only-where-the-record-names-no-package-role.md) | a bare init shows usage only where the record names no package role | clean | settled (director, 2026-12-13) | 100% |
| [F36](./inventory.of=fulcrums.case=F36-a-role-unlinked-by-hand-is-relinked-by-the-next-init.md) | a role unlinked by hand is relinked by the next init | clean | settled (director, 2026-12-13) | 100% |
| [F37](./inventory.of=fulcrums.case=F37-a-repo-actor-on-an-unsupplied-brain-gets-no-record-from-init.md) | a repo actor on an unsupplied brain gets no record from init | clean | settled (director, 2026-12-13) | 100% |