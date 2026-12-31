# S142 — enrollment is never blocked

## .said

2026-12-29, on a proposed table entry, "broken trigg: `rhx init` fails":

> never fail rhx init. if you fail rhx init, you prevent clones from being enrolled to fix it. this is a hard invariant and rule that you need to enbrief and make saylevel in .agent/repo=.this;  i'm sick and tired of this deadlock hazard being proposed repeatedly

then:

> never ever ever block rhx init or rhx enroll. knawmean ? you cant block the critipath of enrollment. they must complain via onstop to get fixed asap. but never block a brain's boot.

then, on the code that still did so:

> check main, we may have fixed that

## .settled

- no fault blocks `rhx init`, `rhx enroll`, or a brain's boot. the broken part is skipped and named, and the stop
  complains until it's fixed
- main had fixed it for mods (#846): the stop refuses the first stop of each turn, and lets the second pass. a trigg, a
  `mech.yml`, and an absent timer ride the same sweep
- main hadn't fixed an absent role package: `rhx init` still exits 1

## .landed

| where | what |
|---|---|
| `rule.forbid.blocks-on-enrollment.md` | the rule, said at boot |
| requirement 39 | owed; requirements 18 and 21 amended |
| F59, F27, F107 | amended |
| the vision, constraints, catalogs, and demos | every refusal at init, enroll, or boot replaced |
