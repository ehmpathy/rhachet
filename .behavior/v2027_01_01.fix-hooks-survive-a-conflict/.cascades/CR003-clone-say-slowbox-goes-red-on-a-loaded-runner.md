---
from: self
repo: ehmpathy/rhachet
task: null
---
# clone.say.slowbox goes red on a loaded ci runner

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

## what happened

a push that changed only route docs went red in ci: `blackbox/cli/clone.say.slowbox.integration.test.ts`,
`[case2]` `[t2]`, "it exits 0 and the record names the `probe-unanswered` reason", got exit 1 where it
expects 0 (run 53242753119, job 164881680469, shard 3 of 3 and the `test-integration` roll-up). a rerun
of the same commit went green. the change touched no clone code, so the pull sat red for one ci cycle
and a rerun, about fifteen minutes.

## the layer that should have caught it

the test itself. it stubs `ss -x` to take 7s and reads `clone get --what buffer` on that box. the
likely cause, unmeasured: on a shared runner the real load adds to the stub, so the read crosses the
bound the test expects it to stay inside. the red job's log was not read to the line that proves it,
so the owner's first step is that read. whatever the cause, a test that passes on one run of a commit
and fails on another has a second input it does not control.

## an idea, to be skepticized

drive the slowness by a clock the test controls, not by wall time added to the runner's own load;
or widen the bound the test asserts to the one the product promises, with the margin written beside it.
