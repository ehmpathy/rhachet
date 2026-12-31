# i006 — a safety hook fails closed

## .statement

a guard is a hook on `hook://brain.onTool` with `when: before`: the one hook that can deny a call. a guard that is
cancelled, quarantined, or gives no verdict denies the call it guards. a guard that gave no verdict never allows. every
other hook that is cancelled or quarantined is skipped, with a line on stderr. a guard quarantined still lets `rhx roles
mech quarantine get` and `del` through, always, so a clone can lift what stops it.

## .baseline

the permission guard breaks `time.wall` and is cancelled; the bash call it guards is denied, with the hook's cancel named
in the reason.

## .boundary cases

- a quarantined guard: every call it guards is denied until its quarantine lifts (`[i005]`), save a call of `rhx roles
  mech quarantine get` or `del`
- a hook that is no guard, cancelled: skipped, with a line on stderr; the call goes on
- a guard that exits 0 with no verdict text: denied
- a quarantined guard that guards every call: the seat runs `quarantine del` and it passes, so the seat lifts it, and no
  human is required (F77, F105)
- a hook in its older form (a bare command with a `timeout`): cancelled at its `timeout`, and never quarantined, since
  it has no `skill://` address, until its role moves it to an `rhx` call; init names it

## .break paths

- a cancel path that treats every guard as skippable · a quarantined-hook skip that ignores that a hook is a guard · a
  guard that denies its own lift · a skipped hook with no word on stderr

## .demo

`case=5` [t3]
