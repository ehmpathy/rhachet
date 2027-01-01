---
from: self
repo: ehmpathy/rhachet
task: null
---
# two enrolls of one roleset race on the AGENTS.md link

🟡 this text will be public, and what is sent cannot be taken back. it names no private fact.

## what happened

the guard of stone 5.3 poured three level-3 reviewers at once. each ran `rhx enroll claude` with the same roles, so each landed on one actor dir (`actor.via.hash=<hash>`). one of them died in `setBrainDirPointerFiles` (`src/domain.operations/boot/setBrainDirPointerFiles.ts:52`) with `EEXIST: file already exists, symlink 'AGENTS.md'`. its lane read as a malfunction, the stone halted, and a taken file and a second run of the guard were owed to clear it. a re-run of the same lane passed.

## the layer that should have caught it

the layout findsert of the brain dir. the doc of that layout says every link is findserted, so a link that an equal process made a moment earlier must read as found, not as a fault. a find-then-symlink pair is a check-then-write.

## a small idea, to be skepticized

- treat `EEXIST` on the symlink as found when the link already points at the intended target, and throw only when it points elsewhere
- a test that enrolls the same roleset twice at once, and reads one actor dir with no error
