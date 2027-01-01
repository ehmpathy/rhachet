---
rework: clean
revoke: two-way
---
# F007 — check package.json for marks before any rule runs

- **the fork**: check `package.json` for marks before any rule runs and refuse each call but the door; or let every rule run, and let `rhx init --hooks` name `package.json` when it cannot read it
- **taken**: the check before the rules, as drawn and approved
- **why**: the `rhx` entry never reads `package.json` (a grep of `bin/`, no hit); only `init` and `introspect` do. so a guard may still run with marks there, and then the check refuses calls that were safe. but a rule that crashes exits with its own code, which claude reads as a non-block (`bin/hooks.dispatch.sh:25`): if a guard does crash on `package.json`, every guard fails open in silence. the check names the fix either way, before the init fails
- **rework**: clean. one file test; if the done-when test shows each guard runs, the check can narrow to the door's text
- **revoke**: two-way
- **confidence**: 65%. whether a guard crashes with marks in `package.json` is a read, not a measure; the done-when test measures it
- **where**: `1.vision.yield.md`, open questions · `1.vision.experience.case=5`
- **verdict**: null
