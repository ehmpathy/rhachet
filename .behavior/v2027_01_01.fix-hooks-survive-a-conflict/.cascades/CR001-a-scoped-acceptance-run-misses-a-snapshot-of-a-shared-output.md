---
from: self
repo: ehmpathy/rhachet
task: null
---
# a scoped acceptance run misses a snapshot of an output many commands share

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

## what happened

the change added one line, `🪝 .gitattributes findserted`, to the stdout of every `rhx init`. the
driver resnapped the acceptance files that name `init.hooks`, `init.full` and `init.hooks.boot-guard`,
each by `--scope`, and each ran green. the first push went red in ci: `rhx.acceptance.test.ts` also
snapshots the stdout of `rhx init +architect`, and its snapshot lacked the line. a local full sweep is
barred, so the gap surfaced only after a push and a five-minute ci run.

## the layer that should have caught it

`git.repo.test --what acceptance` in plan mode. it matches files by the scope a driver types. a
driver who changes a shared output cannot know which other acceptance files snapshot it, and no
tool names them. the test tool already selects impacted files for unit tests; acceptance has no
such index, since its files reach the code through a built cli, not imports.

## an idea, to be skepticized

a plan-mode list of the acceptance snapshots whose text has a line the diff changed among the
output strings of `src` or `bin`, so the driver sees `rhx.acceptance` named before the push.
