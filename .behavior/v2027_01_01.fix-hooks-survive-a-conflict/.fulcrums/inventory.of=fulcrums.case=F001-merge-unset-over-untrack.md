---
rework: clean
revoke: two-way
---
# F001 — `-merge` over untrack for the generated files

- **the fork**: keep the manifest and `settings.of.repo.json` tracked with `-merge`, or untrack both and let install write them
- **taken**: `-merge`. the settings file tells claude to run the dispatcher; untracked, a fresh clone before install runs no hook, so every guard is lost in silence
- **rework**: clean. a two-line change in the block `rhx init` writes
- **revoke**: two-way. an attribute line can be dropped in a later release
- **confidence**: 90%. the red run: `-merge` leaves no marks and a json that parses, in a real two-upgrade rebase
- **where**: `1.vision.yield.md`, cure 1
- **verdict**: the wisher — right, as taken
