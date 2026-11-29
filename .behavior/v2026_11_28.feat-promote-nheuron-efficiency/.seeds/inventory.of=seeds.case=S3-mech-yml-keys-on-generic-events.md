# S3 — mech.yml keys `on:` by the generic hook event

## .said
from the director, on the commander word: every mech.yml line, and the mech.yml schema and parser this pr ships, keys its on: by the rhachet generic hook event (onBoot, onTool, onStop, onTalk, onPermission, with the rhachet filter for the source or tool), never a brain event name (SessionStart, PreToolUse, PostToolUse, Stop, UserPromptSubmit, PermissionRequest, SubagentStop). the brain adapter maps its own events onto the generic ones; a mech.yml line with a brain event name is refused with the fix printed. the pr body speaks the generic names too. push and report the head sha and a grep of the pr diff for on: SessionStart, on: PreToolUse, on: Stop: 0 hits.

## .settled
- `on:` takes `onBoot | onTool | onStop | onTalk | onPermission`, plus the matcher and `when:` filter; F16 already ruled it so, and the commander confirms it
- the adapter alone casts a generic event onto a brain event
- a line keyed on a brain event name is refused at `file:line`, with the generic form as the fix; a brain event that no generic event places (`SubagentStop`) is refused as a brain name too
- the pr body names events by their generic form
- push, then report the head sha and the grep

## .landed
| artifact | where |
|---|---|
| refusal of each brain name | `src/domain.operations/mech/asMechFileOfYamlText.ts` |
| proof | `asMechFileOfYamlText.test.ts`, `hooks.dispatch` acceptance [case12] |
