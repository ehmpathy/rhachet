---
disputes: ergo-contract-snapshots/i001/nitpick.1
confidence: 88%
verdict: null
rework: clean
revoke: two-way
---
# the tarball of the scene is proven by the real pnpm

the reviewer asks for a unit test of the bytes that `genTarballOfPackage` emits.

- reachable: no. a wrong header offset, checksum, or integrity makes a real pnpm refuse the file, and `[t0]` of `pnpmActsOnReleaseAge` installs that file and reads `1.0.0` from `node_modules`; a defect in the helper reddens that test at once
- rational: no. a reader of the helper gains no fact from a second test of the same bytes, and the reviewer's own worry, that pnpm may loosen a check, would make the scene test red at the bump, which is the signal we want
- relevant: no. the helper is test infra with one caller; no promise of the product leans on its bytes
- baseless: no. the scene test was read and ran green in this pull
- reckless: no. a wrong dispute costs one small unit test
- orphaned: no. none, the helper stays pinned by its one caller
