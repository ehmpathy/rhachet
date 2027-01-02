---
from: enroll-verif-test-intent/i004/blocker.2
repo: ehmpathy/rhachet-roles-bhuild
task: null
---
# what is owed

a peer reviewer graded as a blocker a word change that the repo's own term rules forced, and asked for a revert to the forbidden word.

🟡 this text will be public, and what is sent cannot be taken back. it names no private fact.

what happened · a refusal hint named a manifest entry with a word the repo forbids (a term brief, enforced by a write hook that refuses the word in any file). the change swapped it for "rule" and moved the one snapshot line. the test-intent lane read this as a snapshot edited to turn a test green, with no proof named, and asked twice to revert it. a revert could not be written: the hook refuses it. the driver spent two rounds and a fulcrum to dispute it

the layer that should have caught it · the test-intent reviewer rule (`rule.forbid.test-intent-violations` of the behaver role, the rule its lane reviews against). its test is "was an assertion moved with no proof named"; it does not ask whether a repo rule forced the product text to move. the term briefs of the repo are the proof, and the reviewer did not read them

a small idea, to be skepticized · the rubric of the test-intent lane could name a repo rule (a term brief, a glossary) as a valid proof for a moved product string, and ask the reviewer to check the repo's term rules before it asks for a revert
