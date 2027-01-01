---
disputes: mech-test-intent/i002/nitpick.6
rework: clean
revoke: two-way
confidence: 90%
verdict: null
---
# F540: two role packages still call `genTemplate`, and an init tells it

- **the fork:** two snapshots of `rhx init` have a `TypeError` of `bhrain/librarian` and `bhrain/reviewer`, which call `genTemplate`, gone with the v0 stitcher.
  (a) export `genTemplate` again; (b) keep the init's word for it, as it is what a person sees until those packages are upgraded
- **taken:** (b). F337 ruled that no release waits on another, and that a package which calls it breaks until its own upgrade
- reachable: yes. each install with that version of the package prints it
- rational: yes. it is so until the package's next release
- relevant: no. it is the accepted outcome of a ruled removal, and no regression. the init goes on, leaves the hooks of that role as they were, and names the solve: `rhx upgrade --roles …`
- baseless: no. read F337 and its S176, and `5.3.verification.yield.md`, which notes that very text, for these two suites, with its reason
- reckless: no. the export can come back in one commit
- orphaned: no. none, its owner has it already: ehmpathy/rhachet-roles-bhrain#971
- **confidence:** 90%, ruled but for this snapshot
- **where:** `blackbox/cli/__snapshots__/init.actors-yml.acceptance.test.ts.snap`, `init.incremental.acceptance.test.ts.snap`
- **verdict:** null
