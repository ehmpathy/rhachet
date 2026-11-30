# F9 — the rename of `rule` → `divider` lands in its own pr

## .the fork

the commander's review (thread r4734452727) found that "rule" in this behavior means the `─────`
divider that edges claude code's input box, not a `rule.*` brief. he ordered a ban on the term for
aught but a `rule.*` brief.

- **A** — enrule the ban in its home repo (ehmpathy/rhachet-roles-ehmpathy#1594), and sweep this
  repo's divider vocabulary (`isRuleRow`, `RULE_ROW_CASES`, "top rule", "bare rule") in its own pr
- **B** — rename all of it inside #735

## .taken — A, and why at the time

most of the vocabulary predates this pr: about 150 lines across 8 files in
`src/domain.operations/clone/screen/` alone, plus `socket/`, the blackbox suites, and the clone
briefs. #735 carries a nano fix due green on ci today; a sweep of that size would bury the fix in
its own diff and reopen every review lane.

## .rework

dirty: the sweep touches files and contracts this pr never opened. that is exactly why it waits.

## .confidence — 80%, and why it is not higher

the commander may want #735's own new prose (the vision, the experience cases) swept now, since
that prose is what he read. a sweep of only the new prose is clean, and it is the obvious amendment.

## .where

- dream: `.dream/v2026_11_30.fix.rename-rule-to-divider-in-clone-screen.md`
- ban: ehmpathy/rhachet-roles-ehmpathy#1594
