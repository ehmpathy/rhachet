# F25 — three init feedback gaps ride a followup pr

## .the fork

the r010 behavior review named three places where init says too little:

1. a new `.this` lens (a fresh `role=x/boot.yml`) is not ambient, and a bare init, enroll and `actor list`
   say naught about it; only the one-time upgrade report names dropped lenses
2. `rhx init +x` on a recorded role, and `rhx init -x` on an unrecorded one, exit 0 with no line
3. `rhx init +persona.carl` (a typo) gets the generic "role not found" hint, not the did-you-mean
   enroll gives

the i002 round of the same review added a fourth: a root `.gitignore` that ignores `.agent/.actors`
leaves the record untracked, and init says naught. it also proposed item 1 as a read-time tag on
`actor list` and `roles list` rather than an install line. both ride the same dream.

the i003 round added two more report gaps: a record init creates or changes is never named as a file
to commit, so a clone that gets a bare `prepare:rhachet` without the record seeds `['any']`; and the
`+x` and `-x` reports name no role, only a count. both are new init lines with new snapshots, so
both ride the same dream.

- (a) land all three in this pr
- (b) land them in a followup pr, caught as a dream

## .taken

(b). none breaks the wish's outcome: the ambient set is right, the record is right, and each error
still exits with a hint. each one adds a new init output line, a choice of its words, and a
snapshot across the init suites, in a pr already wide.

## .rework

clean — each adds output; none changes what init writes.

## .confidence

70%. item 1 is the sharpest: a maintainer may add a lens and wonder why it never boots. a reviewer
may rule it belongs in this pr.

## .where

`.dream/v2026_12_13.feat.init-feedback-for-lenses-noops-and-typos.md`.

## .verdict

open.
