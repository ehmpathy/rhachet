# F3 — the stale and no-render notices are deferred

**the fork:** (a) no notice at session start, since no hook can run without a render; a stale or absent render is named by `rhx init` and `rhx upgrade` output later · (b) a stale check in the stop sweep · (c) a new `SessionStart` hook.

**taken:** (a), the notice work is left out of this build.

**why:** with no render there is no settings file and no hook, so (c) cannot print the no-render case. (b) adds a fourth check to the stop sweep, against `rule.require.narrow-hooks-to-their-relevance`. zero roles is already told by `rhx init` (`dropped — no ambient role is left`).

**rework:** clean — the output lines are additive, with no caller built on their absence.

**confidence 60%:** the wisher may want the stale notice at session start.

**where:** 5.1.execution, phase 1.

**verdict:** open.
