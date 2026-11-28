# F18 — an adapter declares the hook moments it can place; an adapter that declares none gets #847's four

## .the fork
- (a) wire all seven dispatch events through whatever adapter the brain supplier installs
- (b) `BrainHooksAdapter` gains an optional `hookMoments` declaration; the sync wires only the events an
  adapter declares, and an adapter that declares none gets #847's four (SessionStart, PreToolUse,
  UserPromptSubmit, Stop). a rule on an event its adapter cannot place is named in the init report, never
  dropped silently
- (c) bump `rhachet-brains-anthropic` in the same pr and require it

## .taken
(b). the cli loads the brain's adapter from the installed supplier package (`getBrainHooksAdapterByConfigImplicit`),
not the in-repo `_topublish` copy. the installed `rhachet-brains-anthropic@0.4.3` knows no PostToolUse,
StopFailure or PermissionRequest: under (a), its `translateHookToClaudeCode` writes an `onPermission`
dispatcher under an `undefined` bucket, and an `onStop` + `after` dispatcher under Stop, so StopFailure rules
fire on every stop. (c) couples a framework release to a supplier release; (b) lets each move alone and keeps
an older supplier correct (`rule.forbid.supplier-assumptions-in-the-framework`).

## .the asymmetry it leaves
a derived actor's settings are written by rhachet direct (`asSettingsWithHookDispatchers`), in claude's own event
names, so a derived clone gets all seven wires while the repo actor, synced through an older supplier adapter,
gets four. claude places all seven natively, so the clone is right; the repo actor catches up when its supplier
publishes `hookMoments`. the init report names each stranded rule as `unsupported` until then.

## .rework
clean: one optional field on the adapter contract, one transformer, the dispatcher builders take the event list.
a revert to (a) drops the field.

## .confidence
85%: the installed adapter's source was read (grep, 2026-11-28: no `PostToolUse` in 0.4.3). the open part is
whether the commander would rather ship (c) at once; (b) does not block (c).

## .where
`src/domain.objects/BrainHooksAdapter.ts`, `src/domain.operations/brains/dispatch/asHookDispatchEventsOfAdapter.ts`,
`setHookDispatchersViaAdapter.ts`, the in-repo claude adapter's declaration.

## .verdict
open
