# F9 — the daemon framework is rhachet-owned

- **fork**: (a) one user systemd unit per `cron:` / `sock:` mech (#891, and the nheuron daemons route: cgroup v2, linger, delegation); (b) one rhachet supervisor per git common dir that starts a run at each tick of each cron, listens on each sock, and runs each run as a watched child
- **taken**: (b). systemd is linux-only and needs linger and delegation the host may lack (the nheuron route itself lists that as an unread assumption); rhachet runs on macos (the repo keeps bash 3.2 probes). one supervisor per common dir also gives one place to read the marker per run and one process to count, and it follows a pattern this repo already ships (the keyrack daemon under `src/domain.operations/keyrack/daemon/`)
- **rework**: dirty — roles that adopt the framework write `cron:` / `sock:` mechs against it; a switch to systemd later moves every one
- **confidence**: 65% — the supervisor itself is a long-lived process; it must price its own idle cost. it does not survive a box reboot, by design: rhachet starts naught (`S29`), so the first skill to call `rhx daemon set` after a reboot starts it again, and the boot names each set mech left without one
- **where**: yield `.how it works`; `case=6`
- **verdict**: superseded by F47 (2026-12-02) — the os wakes each cron tick and tree sock event; no
  supervisor, no process of rhachet between runs. the dirty rework is done: the reversed artifacts
  sit in `.archive/`
