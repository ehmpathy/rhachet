# F16 — a `mech.yml` line names rhachet's brain events, never claude's

## .the fork
- (a) keep the patch's `on: <event> <matcher>` with claude's event names (`on: PreToolUse Write`), as 51 lines in
  14 nheuron `mech.yml` files are written today
- (b) `on:` takes rhachet's `BrainHookEvent` (`on: onTool Write`, `on: onPermission Bash`, `on: onStop`), the
  same words a role's `hooks.yml` uses; the brain adapter turns them into claude's names at render, as it does
  for `hooks.yml` today

## .taken
(b). a role is portable across brains (`define.rhachet.v3`); `hooks.yml` already keeps claude's names out of the
role and puts them in the adapter (`CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT`). a `mech.yml` with claude names would be
the first role file bound to one supplier (`rule.forbid.supplier-assumptions-in-the-framework`), and once a release
ships it, every role that writes one inherits that bond. a behavior change against the patch, named in the pr
body; nheuron's 51 lines move once, by a rename the pr body spells out.

## .rework
dirty after release, clean before: until a release carries `mech.yml`, the event words are one table in the
parser. hence decided now, not later.

## .confidence
60%. the commander may prefer nheuron's lines to carry over unedited; an alias of both forms was weighed and
refused, since two words for one event is the synonym `rule.forbid.domain-term-synonyms` blocks.

## .where
`case=4` (the `on:` key in the sample), the yield's open questions.

## .verdict
open — commander's call
