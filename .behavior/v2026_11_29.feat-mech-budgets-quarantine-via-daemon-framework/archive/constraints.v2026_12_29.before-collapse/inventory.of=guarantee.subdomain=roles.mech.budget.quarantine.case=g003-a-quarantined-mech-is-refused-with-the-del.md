# g003 — a quarantined mech is refused, and the refusal names `quarantine del`

## .promise

the refusal of a quarantined skill, per trigg (`[i003]`):

- a call exits 2 before its first process, with a `ConstraintError` that names the skill, the trigg (`call`), and
  the `quarantine del` command, which the caller may run itself, clone or human (F105)
- a hook is skipped by `brain.hooks.dispatch`, with a line on stderr, except a guard (a hook on `hook://brain.onTool`
  with `when: before`), which denies (`[i006]`); `rhx roles mech quarantine get` and `del` always pass a guard
- a cron starts no run. an event for a sock whose matched skills are all quarantined is refused, exit 2, with the
  quarantine and the del named, and no event is kept. where only some are quarantined, the event is kept for the
  rest, and the skipped ones are named (F73)
- each `del` the refusal prints names its `--trigg`, and its `--clone` where one is set. it leads with `rhx roles mech
  cost`; a mod comes last, and only with a measured figure in its `reason`; for a skill at its role's maximum it names
  the upstream path alone
- each seat that enrolls the role is told at boot and at stop: each quarantined skill and its trigg, why, since
  when, how many calls it refused, the repo to fix it in, and the `quarantine del` command. the text
  names who quarantined it apart from who skips it
- a `del` inside a wider quarantine lifts naught, exits 2, and names the wider one

## .exclusions

- the text of the error and of the boot and stop sections, beyond the skill, the trigg, and the `quarantine del`
  command. no refusal names an off switch; none exists (F69)
- the order in which quarantined skills are named

## .proof

`case=4`, `case=5`, `case=9`, each as an acceptance test
