# F13: the bundle build writes in place, with no atomic swap

## .the fork

- (a) build each bundle into a temp dir, then `mv -f` the `.js` and `.jsc` over the live pair, as the `.bc` build did with `.next.bc`
- (b) `bun build` writes the pair in place, after `build:clean` removes the old one

## .taken: (b)

- the window exists only in a tree that builds: a maintainer's checkout. a consumer installs a packed tarball, which is whole before it lands
- in that window a call either finds no `.jsc` and parses the `.js` (slower, same output), or finds no bundle and falls to `run.jit` (`[t2]`). only a call that lands mid-write on the `.js` itself can fail, once, in the tree the maintainer builds
- (a) is two `mv` per bundle plus a temp dir in two build commands; it belongs with the one parameterized build command F06 already defers

## .rework: clean

the build commands only; no runtime code reads how the pair was written.

## .confidence: 80%

the window is short (bun writes each file in one call) and is unmeasured.

## .where

`package.json` `build:compile:bun:run` / `:roles` · F06's dream, item 4

## .verdict

best-guessed.
