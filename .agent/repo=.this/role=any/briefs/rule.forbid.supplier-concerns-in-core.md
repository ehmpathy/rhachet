# rule.forbid.supplier-concerns-in-core

> **core names no brain supplier's vocabulary. a brain's own event names, settings shapes, and
> matcher keys live in its supplier. pave a new one via `src/_topublish/rhachet-brains-*` until it
> can be promoted into the matched `rhachet-brains-*` package.**

core is brain-agnostic: it speaks `BrainHookEvent`, `BrainHookMoment`, `BrainHookDispatchEvent`.
the supplier declares what those are called on its brain (`PostToolUse`, `tool_name`) and core
reads them as data, through the adapter.

## .why

- **a second brain is second class.** a claude event table in core means opencode, codex, or any
  next brain must either fake claude's words or fork core
- **the supplier owns the truth.** claude renames an event; the fix belongs to the release of the
  anthropic supplier, not to a core release that every brain must take
- **core cannot test what it does not own.** a supplier table in core reads as a core invariant,
  and its tests clamp the wrong owner

## .the test

> **would this name change if a different brain sat behind the adapter?**

yes → it is the supplier's. declare it in the supplier; core takes it as input.

| 👎 in core | 👍 in the supplier, read by core |
|---|---|
| `CLAUDE_EVENT_OF_HOOK_MOMENT = { onTool: 'PreToolUse', … }` | `CLAUDE_CODE_BRAIN_HOOK_DISPATCH_EVENTS` in `rhachet-brains-anthropic`, exposed as `adapter.dispatchEvents` |
| `asClaudeEventOfBrainHookEvent({ event })` | `asBrainHookDispatchEventOfBrainHookMoment({ event, when, events })` |
| `if (event === 'PostToolUse')` | `if (moment.when === 'after')` |

## .where a new supplier concern goes

1. **in the supplier package**, when its release can carry it
2. **else in `src/_topublish/rhachet-brains-<brain>/`**, the staged copy of that package, so the
   code already sits where it will ship. core imports it from there through one named seam
   (e.g. `getAllBrainHookDispatchEventsOfAdapter`), never from scattered call sites
3. **then promote** it into the `rhachet-brains-<brain>` release, and drop the `_topublish` seam

## .the boundary

| a violation | not a violation |
|---|---|
| a brain's event, key, or settings name declared in `src/domain.*` | the same name in `src/_topublish/rhachet-brains-*` |
| a branch in core on a brain's own event name | a branch on a `BrainHookMoment` field |
| core imports of a `_topublish` supplier from many call sites | one named seam that falls back to the staged table for an older supplier release |
| | a test that feeds the one real brain's table into a brain-agnostic op |

## .extant cases — fix forward, no sweep

`bin/hooks.dispatch.sh` keeps a claude key table; `claudeCodeSettings` and
`asSettingsWithBrainHookDispatchers` (which writes an actor's claude settings direct, with no
adapter) sit in core and read the staged supplier table. each moves on contact. the parity test clamps the bash table against the supplier's declaration, so the
two cannot drift while both exist.

## .enforcement

- a brain supplier's vocabulary declared in core = **blocker**
- a core branch on a brain's own event name = **blocker**
- a `_topublish` supplier import from more than one seam in core = **nitpick**

## .see also

- `rule.forbid.supplier-assumptions-in-the-framework` — its peer, for role suppliers
- `rule.forbid.unqualified-namespaces` — core names stay qualified as `BrainHook*` / `RoleHook*`
- `infra.composition/define.term.arch.suppliers` — role suppliers and brain suppliers
- `infra.composition/define.term.arch.adapters` — the adapter that carries a supplier's vocabulary
