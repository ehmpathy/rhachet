# F31 — a skill sets every framework mech; rhachet starts naught

- **fork**: a watch is needed only while a pr is open, so a cron that runs always wastes runs.
  who sets a framework mech? (a) every mech runs while the supervisor is up; (b) a mech with
  `start: on-call` is not set until `rhx daemon set --mech <slug>`, others run always; (c) every mech
  is not set until a skill calls `rhx daemon set --mech <slug>`, and is del'd again on `del`
- **taken**: (c), ruled by the wisher. rhachet wires each mech in, as it wires hooks into the brain,
  and never sets one: a skill sets it at the time it needs it, as the brain fires a hook. so no
  `start:` field exists. `set` and `del` are idempotent (findsert, delete): a second push that calls
  `set` while the mech is set is a no-op, so the framework keeps one copy and the skill owns no
  dedupe. that is what a keep cannot give (F33). a run may call `del` on its own mech when its work is
  done. the first `set` starts the supervisor; it exits once no mech is set. a dead supervisor is
  not restarted; the boot names each set mech left without one
- **who may call `set` and `del`**: only a mech of the mech's own role. the declaration grants that
  role full control of its mechs; a role without the mech has none
- **rework**: clean — two verbs and no field
- **confidence**: 95% (both ruled)
- **where**: yield `.what` point 1 and `.how it works` (the daemon framework); `case=6` [t0], [t5];
  `case=14` [t1], [t2]
- **verdict**: ruled 2026-11-30 — rhachet starts naught; skills of the mech's own role set it (`S29`)
- **superseded**: by F47 and F48 (2026-12-02) — a cron or sock installs with its role, as a hook does:
  declared in the build, written as an os unit by `rhx init --crons --socks`, reaped when the role
  goes. no `rhx daemon set` or `del` exists; quarantine is the only brake
