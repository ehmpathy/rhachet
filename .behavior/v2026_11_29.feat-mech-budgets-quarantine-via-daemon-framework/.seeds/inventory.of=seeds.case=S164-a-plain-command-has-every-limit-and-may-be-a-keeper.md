# S164 — a plain command has every limit, and may be a keeper

## .said

2026-12-30, on "only the time limit applies to a plain command, not ram or cpu":

> why not ram and cpu if we are the dispatcher? we should be able to apply the full set for plain commands too; same with
> keepers?

> the reason why direct bash is so common is that rhx itself adds overhead. so direct bash eliminates an extra layer.
> knawmean?

## .settled

- a plain command that a hook runs is under the full set of budget keys, as a skill is
- it may be declared a keeper, as a skill may
- a direct `bash <file>` hook is a first-class form, chosen for its low overhead. no text of ours treats it as one to move away from

## .landed

- F304; the vision's point 0, `[i002]`, `[i003]`, `[i009]`, `[i016]`, usecase 8, matrix 7, blueprint contracts 4, 7, 8, 10, 11, 20 and codepaths a and b
- its third line is settled anew by S166: our docs name the move to `rhx`, since it costs no more
