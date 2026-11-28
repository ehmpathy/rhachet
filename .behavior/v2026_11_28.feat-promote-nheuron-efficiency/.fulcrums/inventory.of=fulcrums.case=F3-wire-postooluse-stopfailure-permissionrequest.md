# F3 — wire PostToolUse, StopFailure, PermissionRequest beside #847's four

## .the fork
- (a) keep #847's four wired events; nheuron's three extra events ride on a hand edit
- (b) extend `HOOK_DISPATCH_EVENTS` and the matcher key table with `PostToolUse` (`tool_name`), `StopFailure`
  (no key), `PermissionRequest` (`tool_name`)

## .taken
(b). under #847 as written, a dispatcher on any event outside the four is "not desired", and
`isHookToTakeBack` deletes it (author `rhachet/hooks.dispatch`). lines 1, 5 and F2 each need one of those wires.
the typed `Record<BrainHookEvent, …>` of #847 forces the key table entry for `onPermission` at compile time.

## .the floor sub-call — answered from #847's code
the floor applies, and it adds no wait. #847's `asHookDispatcherTimeoutSeconds` sets each event's wire to
`max(timeoutFloorSeconds 60, slowest rule) + timeoutMarginSeconds 5`, one rule for every event in
`HOOK_DISPATCH_EVENTS`. the wire is a cap only: the dispatcher's watchdog kills each rule at its own timeout, so a
prompt waits at most as long as its slowest PermissionRequest rule, then goes to the human. nheuron's
`max rule + 5` and #847's floor give the same wait; only the cap differs.

## .rework
clean: a constant and its snapshots.

## .confidence
85% on (b); the sub-call is settled by code.

## .verdict
open
