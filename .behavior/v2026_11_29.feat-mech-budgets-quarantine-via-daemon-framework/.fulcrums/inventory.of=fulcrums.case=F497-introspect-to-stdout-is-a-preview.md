---
disputes: ergo-contract-snapshots/i002/blocker.10
rework: clean
revoke: two-way
confidence: 80%
verdict: null
---
# F497: introspect to stdout is a preview

- **the fork:** `rhx repo introspect -o -` prints the manifest, `mech:` lines and all, and writes no `mech.yml`. a reviewer says that whoever sends it to a file has a manifest that names files no one wrote.
  (a) write each `mech.yml` there too; (b) leave `mech:` out of the print; (c) print the manifest as the real run would write it
- **taken:** (c). it shows what a run would write, and touches no disk
- **why not (a):** a print that writes files is the surprise. [t6] asserts that it writes none
- **why not (b):** then the preview would differ from what the real run writes, which is the one use it has
- reachable: no. the harm asks for `-o - > rhachet.repo.yml`. that stdout also has the `🔭` and `✨` lines of the run, so the file it makes is no yaml, on main as well as here
- rational: no. the real form is the default, with no flag, and no package of ours calls `-o -` in its build
- relevant: no. no line of the wish promises that the print is a file's content
- baseless: no. checked `invokeRepoIntrospect.ts` (the lines it logs ahead of the yaml), and the `stdout-output` snapshot, which has them
- reckless: no. the key is one line of a print
- orphaned: no. none, the real run writes each file ahead of the manifest
- **confidence:** 80%. the words of the help could say `preview`, and someone may prefer that
- **where:** `src/contract/cli/invokeRepoIntrospect.ts`, `src/contract/cli/__snapshots__/invokeRepoIntrospect.integration.test.ts.snap`
- **verdict:** null
