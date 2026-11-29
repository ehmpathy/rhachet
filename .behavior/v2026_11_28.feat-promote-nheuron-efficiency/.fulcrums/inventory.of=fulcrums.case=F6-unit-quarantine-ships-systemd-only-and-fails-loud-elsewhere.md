# F6 — unit quarantine ships systemd-only, and fails loud elsewhere

## .the fork
- (a) ship `tool.quarantine.units.sh` in core rhachet as nheuron built it
- (b) ship it in core, but every verb checks for `systemctl --user` first and exits 2 with a ConstraintError that
  names the absence; a host with no systemd gets no silent no-op
- (c) leave line 8 out of this pr; a host adapter or a separate package owns it

## .taken
(b). the wish closes #864 in this pr, so (c) drops a stated requirement. the verbs mutate the user's systemd
(drop-ins under `~/.config/systemd/user`, a poll timer, masks), linux only; nheuron's own `census` and `install`
error or no-op on macos. (b) keeps the contract and makes the boundary loud.

as shipped: `roles mech units install | strike | poll | census`, each behind `isMechSystemdReachable`
(`systemctl --user show-environment`); a unit's marker lifts through `roles mech quarantine del`, which unmasks
the unit first and keeps the marker where the unmask did not take. an orphan mask has no marker to lift, so
census names `systemctl --user unmask <unit>` as its fix; the dead `tool.quarantine.sh` text is not ported.

## .rework
clean: the check is one guard at the verb entry.

## .confidence
70%. the commander may prefer (c).

## .verdict
open
