# F34 — a clone holder is keyed by its ref alone, box-wide; `prune` sweeps the ref of each clone it reaps

## .the fork

- a clone holder lives under the home dir at `@:<ref>`, with no repo in its key. two repos may each
  carry a clone named `driver`:
  - A. keep the box-wide key; `get` marks `dead` only from the clones of the repo it runs in, and
    `prune` sweeps the slug and serial of each clone it reaps
  - B. key a clone holder by repo and ref, so each repo's `@:driver` holds its own account
  - C. keep the box-wide key, and have `prune` sweep a slug only when no clone of that slug lives in
    any repo

## .taken

A, as the vision draws it: case=4 and case=13 name a clone holder by `@:<slug>` alone, and case=13
[t3] has `prune` sweep it as it reaps. C cannot be built: the clones of other repos are not
enumerable from one repo.

the cost of A: a dead `@:driver` in repo B, pruned, sweeps the holder a live `@:driver` in repo A
reads; A's next spawn falls back to its tree, repo, or grove holder. no account is lost, since the
keyrack keeps the parked token, and one `use --scope @:driver` puts it back. `get` never marks a ref
`dead` that no clone of its own repo carries, so it never reports another repo's clone dead.

## .rework — clean

B adds the repo to `asBrainAuthHolderKey` for the clone kind, and to `asBrainAuthScopesNearestFirst`.
no caller is hardened against the box-wide key.

## .confidence — 70%

the vision never weighs two repos that share a clone slug; the wisher may prefer B.

## .where

`src/domain.operations/brain/auth/account/holder/getAllBrainAuthHoldersOrphaned.ts` ·
`src/domain.operations/brain/auth/account/holder/delBrainAuthHoldersOfClone.ts` ·
`src/contract/cli/invokeClonePrune.ts`

## .verdict — settled A by the driver, 2026-11-24 (clean rework; commander's order to settle clean fulcrums)

A stands. it is what case=4 and case=13 draw, and its worst case is bounded: a cross-repo slug
collision costs one `use --scope @:<slug>` and loses no account, since the keyrack keeps the token
and `get` names the scope on each row. B stays one clean rework if two repos that share a clone slug
turn up in practice.
