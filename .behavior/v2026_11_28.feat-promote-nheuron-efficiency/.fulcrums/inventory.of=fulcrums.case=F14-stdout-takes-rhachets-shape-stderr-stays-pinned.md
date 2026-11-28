# F14 — stdout takes rhachet's shape; the pinned stderr stays byte-equal

## .the fork
- (a) keep every nheuron output string byte-equal, colon separators included (`unpriced: <key>`,
  `quarantined: <key>`, `plan: lift …`, `lifted: …`, `hooks: 3 · holds: 1 …`, `PreToolUse *: rows N …`)
- (b) stdout follows this repo's `rule.forbid.colons-in-stdout` and treestruct rules: each label sits alone, its
  detail on a branch; every word and figure nheuron printed is kept. stderr refusals (`✋ ConstraintError: …`,
  `💥 MalfunctionError: …`) stay byte-equal — the colon rule exempts a stderr header

## .taken
(b). the colon rule binds every new or edited stdout line in this repo; a promotion is new stdout here. the
nheuron suites' asserts carry over as asserts on the same words and figures in the tree form, and each refusal
on stderr keeps its pin. this is an output-shape change, named in the pr body.

## .rework
clean: the renderers are one transformer per verb; the strings move together.

## .confidence
70%. a nheuron consumer that greps a colon line would need its grep moved; the source route's director suites
read these verbs.

## .verdict
open
