# F8 — the husky hook and lock changes ride the practice upgrade, unedited

## .the fork

the behavior-intent lane (5.1 r8, nitpick.5) asks whether the `.husky/check.timestamps.sh` rewrite and its `TIMESTAMPS_LOCK_EXPECTED` change are a hand edit that bypasses the lock, and asks for fixture tests of the new pattern forms.

- (a) keep the hook and lock exactly as the practice upgrade wrote them; tests of the hook belong to the practice
- (b) hand-test or hand-edit the hook in this repo

## .taken, why

(a). `package.json` bumps `declapract-typescript-ehmpathy` 0.50.0 → 0.51.2 in the same worktree, and that upgrade rewrites each `.husky/*` hook and its lock together: the one change the lock's own header sanctions. no line of any hook was hand-edited on this route. the hook's pattern forms are the practice's contract, so their fixture tests belong in the practice repo, where the next upgrade carries them to every consumer. a test here would pin a generated file the next `declapract apply` replaces.

the failhide two lanes flagged in `check.lockfile.sh` is caught as a reseed dream for the practice owner (`v2026_12_02.reseed.declapract-husky-lockfile-hook-failhide`).

## .rework, why clean

revert the practice upgrade from this pr (the `package.json` bump, `pnpm-lock.yaml`, `.gitattributes`, `.husky/*`) and land it as its own pr. no code of #907 depends on it.

## .confidence

85%. the provenance reads from the version bump; the residual is whether the wisher wants the upgrade split into its own pr.
