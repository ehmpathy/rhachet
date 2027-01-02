# F26 — may a mech call an os scheduler on purpose?

- **fork**: a run that calls `crontab`, `at`, `batch`, `systemd-run`, or `systemctl --user enable|start` leaves work
  behind with no budget. (a) a key, `allow.scheduler`, lets a skill that does so on purpose; (b) no key: it is always
  refused, and the refusal names a cron
- **taken**: (b). the only cause to schedule work is a cron's, and a role has crons. no `.sh` of the mechanic, behaver,
  dispatcher, or bhrain packages calls one
- **rework**: clean — a key may be added the day a real case needs it
- **confidence**: 100% — ruled
- **where**: the skill catalog; `a006`; `RoleTrigg`, `.what this shape cut`
- **verdict**: (a) ruled 2026-11-30, reversed 2026-12-29 (S147)
