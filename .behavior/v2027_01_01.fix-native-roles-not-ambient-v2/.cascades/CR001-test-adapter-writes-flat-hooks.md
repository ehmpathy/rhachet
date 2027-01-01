---
from: self
repo: ehmpathy/rhachet
task: null
---
# the test brain adapter writes flat hooks, so a check on hook authors passes on any input

🟡 this text will be public, and what is sent cannot be taken back. it names no private fact.

## what happened

a walk of a bare enroll came back green for a repo whose budgeted native role carries the stop sweep. the green was false. the fixture's test adapter (`rhachet-brains-test`, in the boot-guard fixture) writes flat hook entries, `{ matcher, command, timeout }`. the spawn check reads `entry.hooks`, then `hook.author`. a flat entry has neither, so the check met no hook at all and passed. a real claude writes `{ matcher, hooks: [{ command, author }] }`, and in that shape the same enroll was refused.

## the layer that should have caught it

the fixture adapter. a test double that differs from the real adapter in the one shape a check reads makes every walk over that check vacuous, and a walk with no control that goes red proves naught.

## a small idea, to be skepticized

the adapter of the fixture writes the nested shape with an author, and the fixture ships one hook of an unenrolled role as a control that a check must refuse. this route added such an adapter at `blackbox/.test/assets/brains-test-claude-shape`, and the owner may merge it into the shared one.
