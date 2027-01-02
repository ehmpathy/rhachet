# S16 — refuse a schedule at the call, with a declared allow

## .said

yes! - Refuse at the call: inside an rhx run, put stand-in commands ahead of the real ones for crontab, at, batch, systemd-run, and systemctl --user enable|start. Each one refuses with a ConstraintError that names the daemon framework as the fix. ; ;; lets just do this. once again, we want conformed enforcement.

as long as our measures nudge folks to use the daemon sdk for best practices, that should be enough. (we do want to ensure that callers who on purpose do need to control crontab, systemd, etc can do so though... so maybe we should tell them if they need that on purpose, add # rhachet.quarantine.off --why configures environment or something like that at the top of the docblock ?

## .settled

inside an rhx run, stand-in commands for `crontab`, `at`, `batch`, `systemd-run`, and
`systemctl --user enable|start` refuse with a ConstraintError that names the daemon framework. no
effect check after a run and no diff of scheduled jobs at boot or stop: the refusal is the nudge. a mech
that must control a scheduler on purpose declares so, with a reason, and the stand-ins pass it
through. where the declaration lives is a fulcrum (F26).

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | point 4; `.what escapes` |
| `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.skills.keepers/inventory.of=assumption.case=a006-a-mech-does-not-evade-on-purpose.md` | claim and on break rewritten |
| `1.vision.experience.case=_.md` | `frame.scheduler.adhoc` |
| `.fulcrums/` | F26 |
