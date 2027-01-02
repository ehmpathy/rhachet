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
- **static read, 2027-01-02**: each rule in the live manifest starts one of four ways — `./node_modules/.bin/rhx` (driver, learner), `./node_modules/.bin/rhachet` (behaver, the repo's `roles cost`), `node -e "import('rhachet-roles-bhuild/cli')…"` (dispatcher), `bash .agent/repo=ehmpathy/role=mechanic/inits/claude.hooks/*.sh` (mechanic). none starts via `npx`. a grep of the mechanic hooks, the driver guards and `memory.guard.sh` for `npx |npm |pnpm |package.json` finds each hit in a comment or a pattern match on the call's text; no hook runs npm or reads `package.json`. 👉 open: whether node's module scope lookup for `node -e import(...)` parses the root `package.json`. a read cannot settle it; the done-when test runs each start against marks and settles it
- **measured, 2027-01-02**: acceptance `t21e` puts marks in the fixture's `package.json` and dispatches through the real dispatcher. a call no guard refuses passes (exit 0); `deny me` is still refused by the guard started by `./node_modules/.bin/rhx` (exit 2), by the trap rule and by the standalone block rule; the guard started by `./node_modules/.bin/rhachet` runs (exit 0). no guard crashed into a pass, so no start needed a cure and no check was built
- **confidence**: 95%. measured for the rhx and rhachet starts; the `bash <file>` starts read no `package.json`; the two `node -e` starts are Stop advisories that never exit 2
- **where**: `1.vision.yield.md`, marks in `package.json` · `1.vision.experience.case=5`
- **verdict**: the wisher — turned: measure first. guards that run get no check; a guard that crashes gets its start cured; a check that refuses each call is the last choice
