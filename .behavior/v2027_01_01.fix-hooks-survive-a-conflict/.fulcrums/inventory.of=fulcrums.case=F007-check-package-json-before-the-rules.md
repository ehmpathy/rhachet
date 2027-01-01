---
rework: clean
revoke: two-way
---
# F007 — no check in front of the guards when package.json has marks

- **the fork**: check `package.json` for marks before any rule runs and refuse each call but the door; or let every rule run, measure each guard, and cure the start of any that crashes
- **taken**: measure first, no check. with marks in `package.json`, `Read`, `Edit` and `Bash` each pass, and each guard still refuses what it must. a guard that crashes gets its start cured; a check that refuses each call is the last choice
- **why**: a conflict in `package.json` is the commonest of all; a refuse-all check would stop each read and edit for as long as it lasts. the `rhx` entry never reads `package.json` (a grep of `bin/`, no hit), so a guard started by `./node_modules/.bin/rhx` should run; a crash is a non-block (`bin/hooks.dispatch.sh:25`), which is why each guard is measured, not assumed
- **rework**: clean. a start cure is one command per guard
- **revoke**: two-way
- **confidence**: 80%. the read is clear; the measure of each linked guard is owed in the build
- **where**: `1.vision.yield.md`, marks in `package.json` · `1.vision.experience.case=5`
- **verdict**: the wisher — turned: measure first. guards that run get no check; a guard that crashes gets its start cured; a check that refuses each call is the last choice
