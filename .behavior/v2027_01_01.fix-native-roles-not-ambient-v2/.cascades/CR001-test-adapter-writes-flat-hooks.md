---
from: self
repo: ehmpathy/rhachet
task: null
---
# the test brain adapter writes flat hooks, so a check on hook authors passes on any input

🟡 this text will be public, and what is sent cannot be taken back. it names no private fact.

## what happened

a walk of a bare enroll came back green for a repo whose budgeted native role carries the stop sweep. the green was false. the fixture's test adapter (`rhachet-brains-test`, in the boot-guard fixture) writes flat hook entries, `{ matcher, command, timeout }`. the spawn check reads `entry.hooks`, then `hook.author`. a flat entry has neither, so the check met no hook at all and passed. a real claude writes `{ matcher, hooks: [{ command, author }] }`, and in that shape the same enroll was refused.

the same shape met this route twice more, at the pins of F009 and F012: a first walk left the ambient set still, so the pin it meant to prove was never read, and the walk was green with the pin reverted. the repo-rules reviewer caught both, and each now has a set that moves.

## the layer that should have caught it

the parse inside the spawn check (`getAllHooksOfUnenrolledRoles`). three whys:

1. why was the walk green? the check met no hook
2. why did it meet none? each flat entry read as an entry with no hooks
3. why was that allowed? `entry.hooks ?? []` reads a shape it does not know as empty, so the check passes silently on any entry it cannot parse

the fixture adapter only set it off. the same silent pass would meet a hand-written flat entry in a real settings file, so the check itself is the layer: a guard that cannot read its input should say so, not pass. this repo owns it.

## a small idea, to be skepticized

the check refuses, or at least names, an entry that has no `hooks` array; and the shared test adapter writes claude's nested shape, with one hook of an unenrolled role as a control. this route added such an adapter at `blackbox/.test/assets/brains-test-claude-shape` for its own walk; whether to keep one or two is the owner's call.
