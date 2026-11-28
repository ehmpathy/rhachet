# F5 — safety is resolved once, at parse, never re-derived

## .the fork
- (a) port nheuron's safety test as is: re-derived in five places (`hooks.dispatch.sh` twice,
  `init.hooks.settings.sh`, `tm_wrap`, `tm_strike`)
- (b) the parser emits one resolved field, `safety` = true | false, from `safety:` on the line, else true for a
  `PermissionRequest` rule; every reader consumes that field

## .taken
(b). the five copies already disagree: the parser writes `-` for `safety: false`, so `init` renders a
`PermissionRequest` rule with `safety: false` that the dispatcher then skips (patch lines 1368-1369). one
resolver is the structural enforcement of the invariant "a safety rule over its line stays live".

## .behavior change
none intended; the drift case above becomes consistent (the rule renders and is skipped together, or neither).

## .rework
clean.

## .confidence
85%.

## .verdict
open
