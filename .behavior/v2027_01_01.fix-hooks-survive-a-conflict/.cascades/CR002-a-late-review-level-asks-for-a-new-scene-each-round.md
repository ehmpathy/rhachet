---
from: self
repo: ehmpathy/rhachet-roles-bhuild
task: null
---
# a late review level asks for a new scene each round

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

## what happened

on the verification stone, the first level of reviewers ran dry over three rounds. the third level
then opened, and its snapshot-coverage lane asked in each of its three rounds for a deeper scene of
the same case: first a real rebase, then a role upgrade on one branch, then an upgrade on both. each
ask was fair, and each was a new acceptance scene the driver built and the next round moved past.
the same reviewer had not named the full scene in its first round, so the stone spent three rounds,
about forty minutes of review and test runs, on one critipath.

## the layer that should have caught it

the prompt of that lane, `enroll-verif-snapshot-coverage`, in the verification guard template that
`init.behavior` writes (`templates/5.3.verification.guard`). the prompt asks only "review the diff
for snapshot coverage", so the reviewer grades a critipath one trait at a time, and never says in
one round what the whole scene owes. the template is the one layer every route's lane reads.

## an idea, to be skepticized

the lane quotes the critipath's bdd from the catalog and lists each `then` no test proves, all in
its first round.
