---
rework: clean
revoke: two-way
---
# F006 — say the dropped side, once, at the Stop

- **the fork**: let `-merge` drop the other side's guards until the init, unsaid; or say it on each event while the merge is mid-flight; or say it once, at the `Stop`, refused once as in `case=7`; or return it as `additionalContext` on `PreToolUse`
- **taken**: once, at the `Stop`. claude shows a hook's plain exit-0 output to the clone only on `UserPromptSubmit`, `UserPromptExpansion`, `SessionStart` and `PostModelSwitch` (claude code docs, `hooks`), so a line on each tool event reaches no one. the Stop refusal is the form `case=7` already has
- **not taken**: json `additionalContext` on `PreToolUse` does reach claude, as a system reminder beside the tool result; the verdict names the Stop and no other place
- **rework**: clean. one file test and one refusal at the Stop
- **revoke**: two-way
- **confidence**: 85%. the docs settle that the per-event line is unseen; the Stop is seen, and refused once it never loops
- **where**: `1.vision.yield.md`, cure 1 · `1.vision.experience.case=6` [t4] · `case=7` [t4], [t5]
- **verdict**: the wisher — check that the line is seen; if exit-0 output on `PreToolUse` is unseen, say it at the Stop, refused once, as `case=7`, and nowhere else. the docs confirm it is unseen
