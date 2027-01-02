---
rework: clean
revoke: two-way
---

# F392: how the gate gets into the npm bundle, and stays a program there

- **the fork:** the gate is one binary for x86-64 linux, 1.5 MB. it may be built at install, come as an optional package per cpu, or lie in the bundle.
- **taken:** in the bundle, built by the release's own job. `publishConfig.executableFiles` names each program of `bin/`, since `pnpm pack` takes the exec bit off any file that isn't a `bin` of the package. the release packs with npm, looks at each bit, and runs the gate before it publishes. a compiled program looks for its peers beside itself alone, since bun bakes the path of the box it was built on into it.
- **weighed:** a build at install wants rust on each box. a package per cpu is right once there is a second cpu. where the gate can't run, for its cpu or for any cause, a skill runs unwatched and says so.
- **confidence:** 93%
- **where:** `package.json`; `.publish-npm.yml`; `getAllBinPathsOf`; `blackbox/cli/mech.bundle.acceptance.test.ts`
- **verdict:** null
