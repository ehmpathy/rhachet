# F2 — an `after` hook moves to its true event, in this pr

## .the fork
- (a) carry lines 1 and 6 as the wish names them, and leave the event correspondence as it is
- (b) also carry nheuron's three src hunks that send `onTool` + `when: 'after'` → `PostToolUse` and `onStop` +
  `when: 'after'` → `StopFailure` (`getOneHookDispatchRuleOfBrainHook`, `asBrainHookEventOfClaudeEvent`,
  `asBrainHookOfHookDispatchRule`)

## .taken
(b). on main, an `after` rule lands in the manifest under `PreToolUse` with `when` in field 10, and
`bin/hooks.dispatch.sh` never reads that field: the post hook runs before the tool. line 1's `tool_name` match
on `PostToolUse` has no rule to match, and line 6's `isSameBody` has no wire to move, without these hunks.

## .behavior change, named
an `after` hook that today runs before the tool will run after it. this goes in the pr body as its own decision.

## .rework
clean: three src hunks plus their tests; a revert takes them back.

## .confidence
95%: main's own `constants.ts:5` says an `after` hook "still lands under PreToolUse", and `bin/hooks.dispatch.sh`
reads `f_when` at line 176 and never uses it (grep, 2026-11-28).

## .verdict
open
