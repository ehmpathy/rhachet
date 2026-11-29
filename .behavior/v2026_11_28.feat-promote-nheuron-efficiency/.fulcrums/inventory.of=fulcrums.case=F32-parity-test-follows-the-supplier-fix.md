# F32 — the supplier-parity override waits for the supplier fix

## .the fork
- **drop now**: remove the `eventByCore` override, so the parity suite is red until `rhachet-brains-anthropic` places an after hook under PostToolUse
- **override, tracked**: keep the override on the one after shape, with matcher and timeout still asserted equal, until the supplier ships

## .taken
override, tracked. core now places an `onTool` after hook under PostToolUse (#862); the installed supplier (0.4.3) still places it under PreToolUse. rhachet's own dispatcher places it by core's cast, so the path a seat runs is correct today. a red suite on a fix that lives in another repo blocks every pr here. the follow-up is caught as `.dream/v2026_11_29.reseed.claude-supplier-places-an-after-hook-before-the-tool.md`; its shape of the fix ends with: drop `eventByCore`.

## .rework
clean: one field and its use.

## .confidence
85%.

## .where
`src/domain.operations/brains/dispatch/getOneHookDispatchRuleOfBrainHook.supplier-parity.integration.test.ts`

## .verdict
open.
