---
rework: clean
revoke: two-way
---
# F001 — `-merge` over untrack for the generated files

- **the fork**: keep the manifest and `settings.of.repo.json` tracked with `-merge`, or untrack both and let install write them
- **taken**: `-merge`. the settings file tells claude to run the dispatcher; untracked, a fresh clone before install runs no hook, so every guard is lost in silence
- **rework**: clean. a two-line change in the block `rhx init` writes
- **revoke**: two-way. an attribute line can be dropped in a later release
- **confidence**: 80%. the `-merge` behavior in a real rebase, and on a fresh clone, is not yet measured (F005)
- **where**: `1.vision.yield.md`, cure 1
- **verdict**: null
