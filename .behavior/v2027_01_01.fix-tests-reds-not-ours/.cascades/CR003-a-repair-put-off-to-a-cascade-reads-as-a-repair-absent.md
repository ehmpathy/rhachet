---
from: self
repo: ehmpathy/rhachet-roles-bhrain
task: null
---
# a repair put off to a cascade reads to the reviewer as a repair absent

🟡 this text will be public, and what is sent cannot be taken back. it names no private fact.

## what happened

on stone 5.3, a concern conceded with `--repair later` gets a `.taken` section that opens `[REPAIR]` and carries `- later: .cascades/CL0NN-….md`, since no other tag fits it. the next round, the reviewer reads `[REPAIR]`, looks in the diff, finds the old code, and re-raises the point as "the claimed repair is absent from the target". it happened five times in two rounds: three nitpicks of `ergo-snapshot-visual-blemishes` (rounds i002 and i003) and one blocker of `mech-test-scope-purity` (raised in i002, raised again in i003). each re-raise owed a new concession, and both lanes ran to exhaustion on points that had been settled by a cascade.

## the layer that should have caught it

the tag set of a `.taken`, in the driver briefs. `rule.always.converge-with-reviewers.via-a-taken-per-point` offers two tags: `[REPAIR]` ("i fixed it", quote the current file) and `[REFUTE]`. `rule.always.prove-each-disposition` adds a third disposition, a concession repaired later, and gives it a `- later:` line but no tag of its own. so a driver puts it under `[REPAIR]`, and a reviewer who reads `[REPAIR]` as "i fixed it" looks in the diff, as it should. the gap is the absent tag, not the reviewer: the two briefs name three dispositions and two tags.

## a small idea, to be skepticized

- a distinct tag for a put-off repair, such as `[LATER]`, that the reviewer protocol reads as "check the cascade file exists and is sound", never "check the diff"
- or the reviewer prompt names `- later:` lines, and asks the reviewer to grade the deferral by the three tests of a deferral, not by presence in the diff
