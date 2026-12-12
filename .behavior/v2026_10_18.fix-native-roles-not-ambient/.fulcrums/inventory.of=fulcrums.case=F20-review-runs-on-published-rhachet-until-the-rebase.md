# F20: the 5.1 review runs on the published rhachet 1.50.1, until the rebase

## .the fork

the l3 lanes enroll a peer clone. this tree's own enroll (1.50.0 + this branch) throws the depth cap;
#636 (v1.50.1) replaced it with the leaf rule. two ways to reach it:

- **rebase** onto main — keeps `rhachet: link:.`, so the branch's own enroll carries the leaf rule
- **bump** the devDependency `rhachet` from `link:.` to the published `1.50.1` for the review run

## .taken

bump. ruled by the rhachet-ktlo director, 2026-11-02: the rebase waits for the done gate, after the
box-local actor path cure in the rebase verb.

## .rework

clean, and owed: before the pr, restore `"rhachet": "link:."` in `package.json` and the lockfile
(the rebase onto main does it), relink the roles, rebuild, and re-run the acceptance set. while the bump
stands, `npx rhx` and the blackbox suites load the published 1.50.1, never this branch, so no acceptance
figure taken under it proves #619.

## .confidence

90% — the bump only changes which binary the review lanes call. the risk is a restore that is forgotten,
which this entry exists to prevent.

## .where

- `package.json` devDependencies, `pnpm-lock.yaml`

## .verdict

bump (director). restore owed at the done gate.
