# rule.forbid.boolean-flags-across-contracts

> **no boolean flag crosses a contract: not an input, not a field of an output, not a key of a file.
> name each case, or part the lists.**

## .why

- `true` says naught at the call; a named case says what it is, and takes a third beside it
- a flag on an output makes each caller filter by it, and one that forgets is wrong with no signal

## .the cures

| the flag | the cure |
|---|---|
| on each item of an output: `errors: { error, isHooksKept }[]` | part the lists: `errors` and `spared`. a caller that reads `errors` alone is right |
| on what a fault is: `isUnread` | a named case: `phase: 'load' \| 'use' \| 'find'` |
| on an input, to pick a mode: `{ isForced: true }` | the mode by name: `mode: 'plan' \| 'apply'`, or two operations |
| on a record: `isDone`, `isFailed` | one `status`, a closed set |

## .the bounds

- a predicate (`isRoleWantedHere`) answers one question, and returns a boolean. that is its whole contract
- a local `const` inside one operation crosses no contract
- a flag a human types on a cli (`--force`) is there or not; the operation it calls takes the mode by name
- extant flags stay until a change reaches them

## .enforcement

a new boolean input, output field, or file key = **blocker**
