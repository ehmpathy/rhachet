---
from: enroll-verif-test-intent/i004/blocker.2
repo: ehmpathy/rhachet-roles-bhuild
task: null
---
# what is owed

a peer reviewer graded as a blocker a word change that the repo's own term rules forced, and asked for a revert to the forbidden word.

🟡 this text will be public, and what is sent cannot be taken back. it names no private fact.

what happened · a refusal hint named a manifest entry with a word the repo forbids (a term brief, enforced by a write hook that refuses the word in any file). the change swapped it for "rule" and moved the one snapshot line. the test-intent lane read this as a snapshot edited to turn a test green, with no proof named, and asked in two rounds to revert it. a revert could not be written: the hook refuses it. the driver spent two rounds and a fulcrum to dispute it

why, three times
1. why a blocker? the reviewer saw a product string and its snapshot move together, with no proof named
2. why no proof seen? the proof was a repo term rule, and the reviewer did not read the repo's term rules
3. why not read? the rubric of the lane treats a snapshot updated "without behavioral justification" as suspect, and says to document a real change in the pull. the pull did not name the word change, which is the driver's miss; and the rubric names no repo rule (a term brief) as a justification, so the reviewer asked for a revert, where a check of the term rules would have shown the revert forbidden

the layer that should have caught it · the test-intent reviewer rule, `rule.forbid.test-intent-violations` of the behaver role: it is the rubric the lane reviews against, and it decides which proofs count

a small idea, to be skepticized · the rule could name a repo rule (a term brief, a glossary) as a valid proof for a moved product string, and ask the reviewer to check the repo's term rules before it asks for a revert
