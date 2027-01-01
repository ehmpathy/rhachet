# F3 — no notice at a session's start

**the fork:** (a) no notice at session start · (b) a stale check in the stop sweep · (c) a new `SessionStart` hook.

**taken:** (a).

**why:** no hook can run before an install, and the install renders. the settings and the hook manifest are in git, so a checkout with no render has them, and the install is the step that creates the render. a brief edited by hand is rendered by the next `rhx init`, where a plain claude had no brief at all before this change. (b) adds a fourth check to the stop sweep, against `rule.require.narrow-hooks-to-their-relevance`.

**rework:** clean — the output lines are additive, with no caller built on their absence.

**verdict:** ruled (a) by the shepherd.
