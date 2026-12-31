# F11: bun is an optional dependency, not a runtime one

## .the fork

- (a) `bun` under `dependencies`, as F01 took and as the human named for the lockfile step
- (b) `bun` under `optionalDependencies`, beside `node-pty`

## .taken: (b)

- bun's own postinstall (`node_modules/bun/install.js`) exits 1 when the `@oven` variant is absent and its npm or registry fetch fails: offline, `npm ci --omit=optional`, a hermetic box. it throws `Unsupported platform` on a cpu bun lacks
- under (a), that exit fails the consumer's whole install, before any jit fall can run
- under (b), npm treats the failed postinstall of an optional dependency as non-fatal, and `--omit=optional` leaves bun out whole. `bin/run.bun` then finds no pinned bun and falls to `run.jit` (`a002`, `run.dispatch` `[t2]`): same output, slower
- pnpm: `onlyBuiltDependencies: ["bun"]` stays; the `@oven` sibling is reached either way (`a001`)

## .rework: clean

a two-line move in `package.json`, the check-before command's field read, one test fixture, and the lockfile importer section. no caller reads the field but the build check.

## .confidence: 85%

the npm optional-failure rule is documented npm behavior, not run here: the packed tarball install with `--omit=optional` is refused at this seat. it departs from the human's "bun under dependencies", so it awaits the human.

## .where

`package.json` · `build:compile:bun:check:before` · `blackbox/cli/build.bun.checks.acceptance.test.ts` · `bin.dispatcher.pattern.md` `a003` · supersedes F01's placement

## .verdict

ruled (b), on the director's test: with bun absent, does rhx still run, or does optional only move the failure to first run?

- `run.dispatch` `[t3]`: no `node_modules/bun` at all → `bin/run.bun` execs `run.jit`, exit 0
- `[t2]`: a stub `bun.exe` and no `@oven` variant (a blocked or failed postinstall) → `run.jit`, never the stub
- the jit path needs no bun: `grepsafe` for `from 'bun'`, `require('bun')`, `Bun.` over `src/` → 0 matches; `bin/run.jit` names no bun
- `run.bundle.parity`: the jit leg of all four cells exits 0 with the real output (`roles boot`, `run --skill`, `roles cost`, a piped skill)

⇒ an install without bun runs rhx on jit: same output, slower. the failure does not move to first run; it is gone.
