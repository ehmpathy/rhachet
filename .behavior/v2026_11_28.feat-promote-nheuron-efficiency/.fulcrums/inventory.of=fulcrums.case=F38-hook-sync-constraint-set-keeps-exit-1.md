# F38 — a hook-sync fault set of constraints alone keeps exit 1 here

## .the fork

an after hook on an event with no after moment refuses at sync with a `✋ ConstraintError` and its
hint. `init --hooks` then exits 1 and renders `💥 MalfunctionError: 1 hook sync error`, since a
hook-sync fault set renders at its harsher owner. a set of constraints alone has one owner, the
caller, so exit 2 and a `✋` header would read truer.

- **taken**: pin today's exit 1 and header in the acceptance case (hooks.dispatch [case13] [t0]);
  the brain line still names its own class and fix
- **other**: exit 2 and a `✋` header for a set of constraints alone, in this pr

## .why taken

the change moves the exit and the header of every hook-sync fault set in `init` and `upgrade`, and
the snapshots of suites this pr did not otherwise touch. the harm of the extant exit is small: the
run is nonzero, and the fix is on screen.

## .rework

dirty: callers that read `init`'s exit (ci gates, the route guards) see 1 today and would see 2.
caught as `.dream/v2026_11_29.fix.hook-sync-fault-set-of-constraints-exits-2.md`.

## .confidence

75%. the exit-code rule says 2; the docblock of `asHookSyncFailureHeader` chose the harsher owner on
purpose, and a reader may prefer that one rule for every set.

## .where

`src/contract/cli/invokeInit.ts` (`if (hasErrors) process.exit(1)`),
`src/domain.operations/init/hooks/syncHooksForLinkedRoles.ts` (`asHookSyncFailureHeader`).

## .verdict

open.
