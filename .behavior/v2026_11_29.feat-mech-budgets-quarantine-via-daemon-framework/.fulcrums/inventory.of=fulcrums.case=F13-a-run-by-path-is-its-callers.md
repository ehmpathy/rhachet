# F13 — a skill run by path counts under its caller, and slots count by cmdline

- **fork**: the vision assumed every skill run passes `rhx`. a hook, a cron run, or another skill can run `bash .agent/repo=…/skills/<skill>.sh` directly. then (a) the run is inside its caller's watched tree, so it is cancelled under the caller's budget, not its own; and (b) a `slots` count kept only by `rhx` misses it. options for (b): count slots only for `rhx` runs; or count live pids whose `/proc/<pid>/cmdline` names the skill file
- **taken**: (a) is accepted — the caller owns the cost, and the caller's budget still catches the storm. for (b), count by cmdline: at run start the watcher scans `/proc/*/cmdline` for the skill path (one scan, builtin reads), so a by-path caller still fills a slot. a run by path from no invoker at all (a human shell, a crontab entry) is unwatched; the land gate refuses a crontab write in a skill body, and the pester names no such run
- **rework**: clean — the slot count is one function
- **confidence**: 60% — the `/proc/*/cmdline` scan costs O(processes on the box), ~1ms per 1000 pids by estimate; on a box at 3000 pids that is under the 2ms setup target but not by much. how nheuron's callers invoke `git.crew.poll` (by `rhx` or by path) is unread
- **where**: yield `.open questions & assumptions`; `case=11`
- **verdict**: open
