# F28 — all four kinds ship now, in a closed set

- **fork.** how general the filter is in this behavior
  - (a) `human` only, as the wish's title asks
  - (b) `human` and `said` now, in a closed set that `brain` and `tool` join later
  - (c) all four kinds now: `human`, `said`, `brain`, `tool`
  - (d) arbitrary predicates (regex, jq)
- **taken.** (c). S7 asks for the full exchange, input and output, behind filters, with the human
  intake as one filter; S8 confirms the cursor is "not just intake". (b) narrowed that ask with no word
  from the wisher, which `rule.forbid.dropped-behavioral-requirements` forbids. `human` and `said`
  reuse the classifiers v1 proved; `brain` (assistant text blocks) and `tool` (`tool_use` and
  `tool_result` records) each owe a classifier, fixtures, and a fixture consumer. (d) is left out: a
  closed set keeps a filter cheap and checkable, and a role may filter further in its own skill
- **rework.** clean: drop two members of a closed set, if the wisher prefers (b)
- **confidence.** 80%: the seeds name the whole exchange; the two extra classifiers are the only cost
- **where.** `g001`, `[i007]`, `1.vision.yield.md` § the solution, `case=6`
- **verdict.** taken by S7 and S8; (b) stays offered as a clean rework
