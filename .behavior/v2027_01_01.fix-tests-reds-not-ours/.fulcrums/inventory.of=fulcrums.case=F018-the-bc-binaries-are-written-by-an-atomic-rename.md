---
disputes: enroll-impl-behavior-intent/i005/blocker.4
confidence: 85%
verdict: null
rework: clean
revoke: two-way
---
# the bc binaries are written by an atomic rename

the reviewer says the lock covers one tree of the writer, since `build:compile:bun` writes `bin/run.bun.rhachet-*.bc` and `dist/.build.stamp`.

- reachable: no. the build moves each binary into place with `mv -f`, a rename on one file system. a reader sees the old file or the new file, never a half-written one. the race of #980 was a `dist/` file that `tsc` had written and `tsc-alias` had not yet rewritten, and a rename has no such middle
- rational: no. a rename has no window for a reader to fall into
- relevant: no. the wish names `dist/`, and the lock step covers it. `.build.stamp` is a single small file that only the build reads
- baseless: no. the build command was read for `mv -f`, and a rename is atomic on one file system
- reckless: no. were a later build to write a `.bc` by copy, a reader that meets a half file fails loud at load, and the fix is one line
- orphaned: no. none, the claim of the wish is `dist/` and a future writer of `bin/` is a new wish
