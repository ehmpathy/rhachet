# F236 — a guard's form goes with the rule that is installed

- **amended by F245**: the form is required on a rule, so no rewrite of a manifest can drop it
- **fork**: a guard under `triggs` denies when it crashes; one of the old form passes. F158 has the gate find out which by a look for the call among the declared entries. so once someone edits that entry's `invoke`, the
  guard that is still installed matches no entry, reads as the old form, and passes when it crashes, till the next init
  - (a) a new field in the manifest: an older dispatcher refuses such a line, and locks a brain out (F158)
  - (b) treat a guard with no match as one under `triggs`: each old-form guard would deny on a crash, on the day of an upgrade
  - (c) write the form where the rule is installed, on the `#` line that names it, which each dispatcher skips
- **taken**: (c)
  - a rule under `triggs` has a `#` line that opens with `# triggs · `. the dispatcher reads that line for the rule right below it. a rule with none is of the old form, as every rule is today
  - so `go` says no form, the gate looks for none, and a hook with no gate needs no look in the flat file. the dispatcher passes `--timeout` for an old-form rule alone
  - each actor's manifest is a copy of the rules, so it has the form too
- **the rung**: reuse, of a line that is there today. it takes out two parts of F158: the look by the gate, and the look with no gate
- **amends**: F158
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%
- **where**: blueprint, contracts 7 and 8, codepath b; `[i016]`; usecase 8
- **verdict**: best-guessed 2026-12-30, from a peer review
