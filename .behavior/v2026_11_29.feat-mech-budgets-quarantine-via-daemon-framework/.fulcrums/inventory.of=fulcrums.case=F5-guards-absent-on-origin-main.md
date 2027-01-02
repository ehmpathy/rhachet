# F5 — the six demo skills carry no guard on nheuron origin/main

- **fork**: the wish says each of the six is guarded by `exit 2` on its first line, and the demo should take the commit before the guard. a read of origin/main (tip `85203709`) shows `#!/usr/bin/env bash` on line 1 of all six, and no commit in any path history adds a guard
- **taken**: run the demo against the current origin/main bytes (they are the pre-guard bytes); the guards likely sit in a local tree or an unpushed commit on the commander's box
- **rework**: clean — the demo fixture is a byte copy at a named sha; a different sha swaps in
- **confidence**: 85% — the read covered all six paths and their histories; two local nheuron worktrees were not read
- **where**: `case=10`; groundwork
- **verdict**: open — confirm with the wisher which sha the demo should pin
