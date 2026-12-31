# F4 — `clone get @self` lands with `say`

## .the fork

the wish names `rhx clone say`. #907's shape of the fix names `say` and `get`.

- (a) both talk verbs take `@self`
- (b) `say` only

## .taken, why

(a). both verbs parse through the one `asCloneRef`; a `{ by: 'self' }` variant reaches both for free. (b) would need a branch to refuse `@self` on `get`, the exact asymmetry the wish fixes between `boot` and `say`.

## .rework, why clean

drop the `get` case and its test.

## .confidence

90%.
