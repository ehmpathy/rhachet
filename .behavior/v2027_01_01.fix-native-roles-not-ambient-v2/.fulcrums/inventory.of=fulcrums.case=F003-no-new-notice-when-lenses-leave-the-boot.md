---
rework: clean
revoke: one-way
---
# F003 — no new init notice when lenses leave the boot

## .the fork

a maintainer who leaned on a lens in every session loses it at the upgrade. what tells them?

- (a) the extant readout count (`upgraded — 21 roles` → `upgraded — 15 roles`) and the release note
- (b) a new init line that names each lens that left the boot, beside `rhx enroll claude --roles +<lens>`
  and the `actors.yml` cure

## .taken

(a): the wish bounds the work to the no-manifest default alone. a new readout is a new surface with its
own snapshots, and its value fades after one upgrade.

## .rework

clean: (b) is additive, one readout, one snapshot.

## .revoke

one-way: the release ships to consumers; a session that lost a lens the human leaned on cannot be
un-shipped. a human rules on (a) before the release.

## .confidence

75%: the issue's measured repo had 14 clone-only roles, so for its maintainers the drop is the point. a
repo whose lens is a daily tool sees only a count change.

## .where

`src/domain.operations/boot/asBrainDirSyncReportLines.ts:75-85`.

## .verdict

(a), ruled by the wisher on #966, 2027-01-01. no new init line. the pull and the release commit name the
loss: a repo with no manifest boots fewer roles, and a role comes back by `--roles +<role>` or by the
`ambient:` list.
