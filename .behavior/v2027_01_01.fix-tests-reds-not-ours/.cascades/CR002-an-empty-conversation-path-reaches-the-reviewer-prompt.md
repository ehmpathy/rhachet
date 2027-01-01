---
from: self
repo: ehmpathy/rhachet-roles-bhrain
task: null
---
# an empty conversation path reaches the reviewer prompt

🟡 this text will be public, and what is sent cannot be taken back. it names no private fact.

## what happened

the level-3 reviewers of stone 5.3 are declared with a prompt that ends `read the prior peer-review conversation at $conversation to catch up on context.` on their first round no conversation existed, so `$conversation` expanded to an empty string. each reviewer got `read the prior peer-review conversation at  to catch up on context.` one said so in its review, and asked for the path; each read the diff blind of the rounds the lower levels had absorbed, and raised again points those rounds had already put off to cascades.

## the layer that should have caught it

the guard variable expansion. `$conversation` was shaped for the `--conversation` flag of `rhx review`, whose parser reads an absent flag as the first round (`src/contract/cli/review.parseReviewArgs.test.ts`, case3). an `enroll -p` lane splices the same variable into prose, where empty has no such sense. the expansion knows when a variable has no value, and the guard author cannot know in advance which round is the first. a blank substitution inside a sentence is silent, and the reviewer cannot tell a blank path from an absent file.

## a small idea, to be skepticized

- expand `$conversation` on a first round to a path that exists and says "no prior round", or to the peer reviews of the lower levels of the same stone, which are the context a higher level most needs
- refuse a guard run where a declared variable expands empty inside a `run:`, with a hint that names the variable
