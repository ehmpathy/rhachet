# F6 — the vision's pushback footnote keeps its `overturned by` form

## .the fork

the repo-rules lane (5.1 r1, blocker.1) reads the vision's `## .pushback footnote` as revision accretion (`rule.forbid.revision-accretion-in-deliverables`) and asks for its two `overturned by` lines to move to a review record.

- (a) keep the footnote: each line names a prior decision, where it was made, and the read that overturns it
- (b) cut the footnote from the vision; say only the current facts

## .taken, why

(a). the wish dictates this exact artifact and shape: `0.wish.md:26-30` asks that each deliverable end with a `## pushback footnote`, one line per prior decision this work pushes back on, in the form `<the decision> — <where it was made> — overturned by <the stat or read>`, and refuses a pushback with no read behind it.

the rule targets a different shape: a deliverable that layers its OWN draft trail ("an earlier draft claimed X — retracted"). the footnote names no draft of this vision. it names decisions made elsewhere (`asCloneBootDriftLines.ts:12-14` in #770, `define.address-sigils.md:101-102`) and the measured read that moves past each. it is the proof of thought the wish asks for, placed last so the body leads with the solution.

## .rework, why clean

delete the two-line section from `1.vision.yield.md` and from the pr body. no code, test, or caller depends on it.

## .confidence

90%. the wish's words are explicit; the residual is whether the wisher meant the footnote for the pr body only, not the vision. the vision already carries it, and the pr body copies it.
