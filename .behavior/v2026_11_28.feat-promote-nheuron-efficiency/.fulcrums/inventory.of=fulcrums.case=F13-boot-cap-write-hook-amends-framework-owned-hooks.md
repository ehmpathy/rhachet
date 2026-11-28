# F13 — the boot cap write hook amends `rule.forbid.framework-owned-hooks`

## .the fork
- (a) add the write-time `onTool` hook (`Edit|Write|MultiEdit`, `bin/boot.cap.check.sh`) beside the extant Stop
  sweep in `getAllRepoThisRolesWithHooks`
- (b) ship only the snapshot-backed Stop verdict; the write-time refusal stays a role hook

## .taken
(a), with the rule's exception list amended by name in the same pr. #863 asks for the refusal at write time,
where a cure is one edit away; the Stop sweep already sits on that exception list, so the write hook joins it
for the same reason (a `.this` role has no package to ship its own hook). the bash front exits with no fork
when the payload names no `.agent/repo=.this/role=` path, so a write outside a `.this` role costs no node start.

## .rework
clean.

## .confidence
75%.

## .verdict
open
