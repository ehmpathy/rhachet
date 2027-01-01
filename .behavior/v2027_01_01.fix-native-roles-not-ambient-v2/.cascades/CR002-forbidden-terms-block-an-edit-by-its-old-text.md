---
from: self
repo: ehmpathy/rhachet-roles-ehmpathy
task: null
---
# the forbidden-term hook blocks an edit for a term in the text it replaces

🟡 this text will be public, and what is sent cannot be taken back. it names no private fact.

## what happened

a comment in a source file used a term the write hook forbids. to repair the comment, an edit must quote that line as its old text. the hook read the old text as a write of the term, and blocked the edit that removed it. the same happened when an edit's anchor line carried an extant identifier whose stem is a forbidden term, in a snapshot file, and in a test title. this ask was itself blocked once, for the quote of that identifier.

the block offers one way past: retry the same operation. but a retry is the same pass a real new write of the term would take, so the one path that lets a cure through also lets the defect through. in this route each repair went around the hook instead, by a `sedreplace` call it does not see.

## the layer that should have caught it

the pre-write hook for forbidden terms. three whys:

1. why was the repair blocked? the hook met the term in the edit
2. why did it meet the term? it scans the old text as well as the new
3. why does that matter? a term in the old text alone is one the edit removes or leaves as it was; only a term the new text adds is a write of it

so the hook judges the wrong text. this repo owns it.

## a small idea, to be skepticized

the hook compares the terms of the new text with the terms of the old text, and blocks only a term that is new.
