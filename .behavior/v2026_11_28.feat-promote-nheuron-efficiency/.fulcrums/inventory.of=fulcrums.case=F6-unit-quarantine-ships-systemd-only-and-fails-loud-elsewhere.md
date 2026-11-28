# F6 — unit quarantine ships systemd-only, and fails loud elsewhere

## .the fork
- (a) ship `tool.quarantine.units.sh` in core rhachet as nheuron built it
- (b) ship it in core, but every verb checks for `systemctl --user` first and exits 2 with a ConstraintError that
  names the absence; a host with no systemd gets no silent no-op
- (c) leave line 8 out of this pr; a host adapter or a separate package owns it

## .taken
(b). the wish closes #864 in this pr, so (c) drops a stated requirement. the verbs mutate the user's systemd
(drop-ins under `~/.config/systemd/user`, a poll timer, masks), linux only; nheuron's own `census` and `install`
error or no-op on macos. (b) keeps the contract and makes the boundary loud. the dead `tool.quarantine.sh` and
the `orphan-mask` fix text that points at it are not ported; census names `roles mech quarantine del` instead.

## .rework
clean: the check is one guard at the verb entry.

## .confidence
70%. the commander may prefer (c).

## .verdict
open
