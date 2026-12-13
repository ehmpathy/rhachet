# F34 — the 22 test edits r012 flags follow contracts this wish replaced

## .the fork

the 5.3 `enroll-verif-test-intent` review (i004, r012) tallied 22 blockers from a prose body. it
flags every changed or removed assertion as a loosened criterion. the guard handed it a blank
conversation path, so it read the diff with no record of the decisions behind it. its body tags no
point with an ordinal.

- (a) dispute each point: every edit follows a contract a decision on record replaced, an
  assertion moved to a narrower suite, or a render another reviewer asked for. cite the decision
  per point
- (b) concede and restore the old assertions: that would re-assert the contracts the wish removed
  (a role list in `prepare:rhachet`, `--prep` that requires `--roles`, a `.this` role that cannot
  be removed, an init that never unlinks)

## .taken

(a). each edit names what it proves (`rule.forbid.test-edit-without-named-proof`): a contract the
change replaced retires its test; an invariant amended on record moves its test with it.

the ordinals follow the review's own order, one per point, as F26 settled for r010:

| ordinal | point | decided by |
|---|---|---|
| blocker.1 | `init --prep` with no `--roles` exits 0 | S7, F10 |
| blocker.2 | `init --keys` with no `--roles` follows the record | F10, F16 |
| blocker.3 | a broken hook import fails `init --roles broken` | F15 |
| blocker.4 | a bare init shows no usage where the record has a package role | the usage gate; the positive variant is `init.acceptance` [case6] |
| blocker.5 | `init -homegrown` succeeds | S5, F8 |
| blocker.6 | an exact `--roles` list unlinks a role it omits | requirements case=1, amended; F22 |
| blocker.7 | `rhx init` hooks sync with no `--hooks` | F10 |
| blocker.8 | a second `init --hooks` reads `no changes needed` | F10: the link already synced; `created` is asserted on the link |
| blocker.9 | `actor list` names two actors | F2, F5: init records the repo actor; the hash actors still count 1 |
| blocker.10 | `getPrepareCommand` lost its role and hook cases | S7 |
| blocker.11 | `persistPrepareEntries` lost three role and hook cases | S7 |
| blocker.12 | the `--prep requires --roles` test is gone | S7, F10 |
| blocker.13 | the replay asserts a bare `rhachet init` | S7 |
| blocker.14 | `init.focus` no longer deletes and restores the foci record | S7: the record is tracked; the replay names no focus |
| blocker.15 | `init.hooks` removes a role via `init -tester`, not a hand unlink | S4, S6: the record names the role, so the next init relinks a hand unlink |
| blocker.16 | `asPrepareRhachetRolesDelta.test` deleted | S7: its subject is deleted |
| blocker.17 | `setPrepareRhachetRolesDelta.integration.test` deleted | S7: its subject is deleted |
| blocker.18 | `asExitCodeWithDriftFaults.test` deleted | renamed to `asExitCodeWithMalfunction`, same two branches, its own test |
| blocker.19 | `role-inits-meet-split-layout` drops the `'{}\n'` assertion | requirements case=8: the findsert is proven in `setBrainDirSettingsLayout.integration` [case1] |
| blocker.20 | `findsertActorOndisk` drops the `rolesDelta: null` assertion | F5: an enroll writes no repo actor record; the case asserts that, and [case3c] guards a curated record |
| blocker.21 | output formats rewritten (hook trees, the tip, keyrack `=` leaves) | `rule.forbid.colons-in-stdout`, raised by repo-rules in i002 and i003 |
| blocker.22 | `jest.mock` in `invokeInit.integration` and `execUpgrade.test` | the first is a documented `.mock/.why/.real` exception; the second is an extant unit file with ten mocks on main (F17, F24) |

## .rework

clean — a re-disposition per ordinal; no code moves.

## .confidence

70%. the decisions are on record; the ordinal split of a prose body is the guess.

## .where

`.reviews/peer/5.3.verification._.review.i004.9396be2742596b1082.r012._.taken.by_self.enroll-verif-test-intent.md`.

## .verdict

open.
