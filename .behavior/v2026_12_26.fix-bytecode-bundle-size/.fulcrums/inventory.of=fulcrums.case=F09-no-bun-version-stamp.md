# F09: no bun-version stamp beside the bundles

## .the fork

- (a) the build writes `bin/run.bun.rhachet-bun.version`; `bin/run.bun` reads it and the chosen bun's `package.json` version via `read`, and falls to jit on a mismatch
- (b) no stamp. the exact pin in `dependencies.bun` and the build check (case 6) are the guards

## .taken: (b)

- the bun `bin/run.bun` reaches is rhachet's own dependency, pinned exact: `$SCRIPT_DIR/../node_modules/bun`, or the `bun` dir beside rhachet in a pnpm layout. a different version reaches it only via a consumer's `pnpm.overrides`, a deliberate act
- under a mismatch, bun parses the `.js` and ignores the `.jsc`: slower, never wrong. a fall to jit under a mismatch is slower still, so the stamp would trade one slow path for a slower one
- the stamp adds a build artifact, a packlist entry, and a read per call, for a case no default install reaches

## .rework: clean

one more file in the build, one `read` in `set_bun_binary`. no caller depends on its absence.

## .confidence: 80%

the cost of a `.jsc` mismatch was not measured on bun 1.3.5; it is reasoned from bun's documented bytecode cache behavior.

## .where

`bin/run.bun` `set_bun_binary` · `package.json` `build:compile:bun:*`
