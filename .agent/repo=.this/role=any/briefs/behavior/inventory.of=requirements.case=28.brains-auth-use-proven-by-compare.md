# requirement: `rhx brains auth use` lands at each scope, proven by a before/after account compare

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

`rhx brains auth use` puts a stored account to use at the scope the caller names, as a required
input with no default. which scopes exist is decided by the vision, never fixed here. at the scope
named, proof that it landed is a compare of the account (email, orgId) read from that scope before
and after. the exit code alone never counts as proof: a write that moves naught must not
report success.

## .clamp

every scope built under `.behavior/v2026_11_14.feat-brains-auth-use-get-set/`: grove, repo, tree,
and one clone (`@:<slug>`):

- `src/domain.operations/brain/auth/account/holder/getOneBrainAuthScopeFromInput.ts` — the scope is
  a required input; each of the four is accepted, and any other names the four
- `src/domain.operations/brain/auth/account/setBrainAuthAccountInUse.ts` — `before` and `after` are
  each the account a spawn at the scope would read, along its chain nearest first: the email its
  holder names and the org its record holds. success only when `after` names the target, read from
  the scope's own holder. a rival account there throws `MalfunctionError: <scope> changed mid-use`;
  no account, or the target read from a farther holder, throws `MalfunctionError: use did not land`
  (exit 1). an env credential that outranks every holder throws `ConstraintError: use would not
  land` (exit 2) before any write, since the fix is the caller's env. the read, the write, and the
  read back run under the scope's holder lock (`withBrainAuthHolderMutex`), so a rival `use` takes
  its turn after and reads this one's account as its `before`; `landed` is never reported for a
  write a rival `use` overwrote within the section
- `src/contract/cli/invokeBrainsAuthUse.ts` — no default scope; names the live clones the move reaches

a holder carries an email and a token, never an org; the org is read from the account's record,
which `set` wrote from a profile read with that same token.

## .proof

owed — the same compare against at least two real claude subscriptions (held with fulcrum F6, the
seat set aside for tests).

partial, held today, over real holder files in a temp home and a fake keyrack:

- `setBrainAuthAccountInUse.integration.test.ts` — [case1] grove (first use from none, then a move),
  [case1b] a rival that holds the grove lock, [case2] `@:driver2`, [case3] tree then repo in a real
  git checkout, each `before ≠ after` and `after = target`; [case5]–[case7] the refusals before any
  write; the rival write and the write that never took, each a fail with naught claimed; [case4] an
  account already at the scope reads `unchanged`
- `blackbox/cli/brains.auth.acceptance.test.ts` — the built cli: no scope, a bad scope, an
  outranker, and the account check; [case12] the landed path over two accounts parked in a temp
  home's keyrack: `before = none` → a, then a → b, then b → a in json, each read back from the grove

## .merge gate

the pr that ships `brains auth use` (#760) does not merge to main while the real-seat proof above is
owed. the gate is held by the 5.3 handoff to the foreman (wall 1, F6), which names this entry; only
the wisher may lift it, by name, in this entry.

## .source

the wisher, 2026-11-14, wish `.behavior/v2026_11_14.feat-brains-auth-use-get-set/0.wish.md`
(task ehmpathy/rhachet#747), `.what` and `.done when`.

amended by the wisher, 2026-11-23, in the #760 review: the scope is an input the caller chooses, and
the set of scopes is the vision's to decide, never copied from the wish.
