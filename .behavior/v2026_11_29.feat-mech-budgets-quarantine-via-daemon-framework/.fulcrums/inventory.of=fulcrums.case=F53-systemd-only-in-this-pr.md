# F53 — systemd only, in this pr

- **fork**: F47 names two os backends, systemd `--user` and launchd; the mech catalogs repeat both.
  but the run gate rests on cgroup v2 (`a001`, F21), which macos lacks, so a launchd box could wake a
  run that no budget can bound. (a) systemd `--user` only; a launchd box refuses `--crons` and
  `--socks` as a box with no timer does, exit 2; (b) ship launchd units too, and refuse each run at
  the gate on a host without cgroup v2; (c) ship launchd units with a weaker law there
- **taken**: (a), best-guessed. (b) writes units whose every wake is refused: noise with no use. (c)
  breaks "never run unwatched" (`a001`)
- **rework**: clean — the backend is one adapter; launchd is a later adapter once a budget backend
  exists on macos
- **confidence**: 75% — the wisher has not ruled on macos; the catalogs (another fork's) still name
  launchd
- **where**: F47 `.fork`; the cron and sock catalogs; `case=6` [t5]
- **verdict**: ruled 2026-12-03 — (a), and more: ubuntu only, per `a001`. no launchd adapter, now or
  as a named later one; the catalogs drop every launchd mention
