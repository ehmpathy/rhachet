# F37: the split of the mech and intake cli arms into a file each rides a later pr

## .the fork

the arch-opport-decomposition lane (approved) asks that each `roles mech` and `intake` arm take its own file,
and that the scene getters return their refusal rather than print it.

- **split now**: eight new files, four callers, ~1000 lines moved
- **split later**: one dedicated refactor pr, byte-equal snapshots as its proof

## .taken

later, caught as `dreams/v2026_11_29.refactor.mech-and-intake-cli-arms-take-a-file-each.md`. the shared refusal
seam (`emitCliRefusal`) lands here, so every refusal already carries its echo and exit code; what waits is file
grain alone, with no behavior change.

## .rework

dirty: the split moves code across eight files while this round's blackbox snapshots are mid-resnap.

## .confidence

70%. the lane approved; the commander may want the grain in this pr.

## .where

`src/contract/cli/invokeRolesMech.ts`, `src/contract/cli/invokeIntake.ts`, `src/contract/cli/getOneMechUnitScene.ts`

## .verdict

open.
