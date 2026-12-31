# requirement: any actor lifts a quarantine with one `del`

part of the [requirements inventory](./inventory.of=requirements._.md).

## .the requirement

`rhx roles mech quarantine del --skill <skill> --mode apply` lifts every quarantine of that skill in this worktree, on every
trigg, for a clone or a human alike. `--trigg` and `--clone` narrow it, and `--scope grove` widens it to the box
(`case=40`). it runs no trial and asks for no test case. the next runs are watched as ever, so a skill that is still too
costly is quarantined again.

a `del` that sits inside a wider quarantine lifts naught, exits 2, and names the wider one.

a lift is always allowed: `rhx roles mech quarantine get` and `del` pass a quarantined guard, so a clone can lift what
stops it (amended by the wisher, 2026-12-29, seed S151).

## .clamp

owed.

## .proof

owed. acceptance tests: a clone lifts a quarantined skill, and a skill quarantined on a sock, and each runs at its next
call; a skill that breaches three more times is quarantined again; a `del` inside a wider quarantine exits 2; with a
quarantined guard on every tool call, `get` and `del` still pass.

## .source

the wisher, 2026-12-29 (seeds S127, S133; fulcrum F105), in
`.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`.
