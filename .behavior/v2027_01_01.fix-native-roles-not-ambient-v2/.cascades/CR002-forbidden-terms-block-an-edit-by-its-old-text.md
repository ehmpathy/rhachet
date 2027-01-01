---
from: self
repo: ehmpathy/rhachet-roles-ehmpathy
task: null
---
# the forbidden-term hook blocks an edit whose old text has the term, so a file cannot be repaired

🟡 this text will be public, and what is sent cannot be taken back. it names no private fact.

## what happened

a comment in a source file used a term the write hook forbids. to repair the comment, an edit must name that line as its old text. the hook reads the old text as a write of the term, and blocks the edit. the same happened in a snapshot file and in a test title. each time the repair went around the tool, through a `sedreplace` call, which is the very route the hook exists to keep narrow.

## the layer that should have caught it

the pre-write hook for forbidden terms. it should judge the text a write adds, never the text it removes: an edit that takes a term out is the cure, and a block on it traps the file.

## a small idea, to be skepticized

the hook compares the terms of the new text with the terms of the old text, and blocks only a term that is new.
