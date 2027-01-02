# F10 — the dispatcher rename is text-only here

- **fork**: the wish says the commander settled `hooks.dispatch.manifest` → `settings.of.role.hooks.jsonc` and `hooks.dispatch` → `brain.hooks.dispatch`, and to name the dispatcher by its new name in every text this behavior writes. perform the file and format rename here, or only use the new name in text
- **taken**: text only. the file rename is a format change (v1 is `\x1f`-split records read in bash; `.jsonc` needs a new parser on the hot path) and touches ~89 lines plus 21 tracked files across the whole open stack; it would conflict with every branch that edits `bin/hooks.dispatch.sh`
- **rework**: clean — a later pr renames; the texts already match
- **confidence**: 70% — the wish words it as a text rule; the prior nheuron vision put the rename first
- **where**: every rendered stdout
- **verdict**: open
