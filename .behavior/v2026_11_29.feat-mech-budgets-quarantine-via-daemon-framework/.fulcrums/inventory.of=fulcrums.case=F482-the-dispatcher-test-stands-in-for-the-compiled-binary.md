---
disputes: ergo-acceptance-journey-coverage/i001/nitpick.7
rework: clean
revoke: two-way
confidence: 65%
verdict: null
---
# F482: the dispatcher test stands in for the compiled binary

- **the fork:** `hooks.dispatch.tell.integration.test.ts` drives the real bash dispatcher, with a stand-in for the compiled `mech notices` and `mech words` binary. a reviewer asks for the real one.
  (a) run the real binary; (b) keep the stand-in, named by `.mock`, with the real tests of the binary beside it
- **taken:** (b). the stand-in is the file `run.bun.rhachet-roles.bc`, which the dispatcher runs. the test proves what the dispatcher does with an answer, and with none
- **why not (a):** that binary is made by the `build:compile:bun:roles` command (a `bun build --compile`), and an integration run does not build it. to build it in each run is a cost for a test whose subject is the dispatcher
- reachable: yes. the stand-in runs in each pass of the suite
- rational: no. a real binary needs a build in each integration run
- relevant: no. the rule's ground is that a mock of the subject proves only the mock. the subject here is the dispatcher, and it is real. the stand-in is documented inline, as the exception of the rule asks
- baseless: no. checked the docblock (`.mock`, `.why`, `.real`, at lines 10 to 12), `execMechNotices.integration.test.ts` and `asStopWordsJoined.test.ts` (both exist in `mech/notices`), the `build:compile:bun:roles` entry of `package.json`, and `bin/hooks.dispatch/gates.sh` (it runs the file by that name)
- reckless: no. a later swap for the real binary is a change of the stand-in's setup
- orphaned: no. none, what the binary finds is proven by its own suites, and the dispatcher's act by this one
- **confidence:** 65%. the build cost is our ground, and no file of the tree says it. the docblock says only that what they find is proven beside them
- **where:** `src/domain.operations/mech/notices/hooks.dispatch.tell.integration.test.ts`
- **verdict:** null
