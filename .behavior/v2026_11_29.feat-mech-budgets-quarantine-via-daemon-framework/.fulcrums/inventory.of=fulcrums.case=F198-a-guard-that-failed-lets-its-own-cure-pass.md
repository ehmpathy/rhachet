# F198 — a guard that failed lets its own cure pass

- **amended by**: F207, an exit 2 with a crash's words is a crash; F213, what passes depends on why it denied; F275, `pnpm install` or `npm install` passes where the guard's package isn't installed; F274, an edit of `.agent/actors.yml` passes while it is at fault
- **fork**: a guard over every tool overruns each time, or crashes on a typo. it denies each call, so it denies the edit that would mend it. a lift lasts one call. who
  cures it?
  - (a) a person: against usecase 8, "a clone can free itself, with no human"
  - (b) a guard that crashed passes the call: then the deploy guard that broke lets a deploy through (F154 says never)
  - (c) the denial stands for all but the calls that cure that guard
- **taken**: (c). `isMechCureCall` says yes to:
  - `quarantine get`, `quarantine del`, `mech cost`, and a bare `rhx init`, each as a whole call by itself
  - a read, an edit, or a write of one file, by the brain's own file tools, in the home of a guard that failed: its `repo=.this` role, a mod of its role, or
    `.agent/budget.mech.yml`
- **a guard that itself said no is obeyed**, on these calls too
- **what it opens**: while a guard is broken, a clone may change that guard's own files with no judge. it could have done so the day before, too, as far as that guard
  goes; and any peer guard that works still judges the edit
- **the rung**: add. disown is (a), eliminate is (b), and there is naught to reuse or constrain that reaches a guard's own file
- **amends**: `[i016]`, F77 and F105, which let the lift alone pass
- **rework**: clean · **revoke**: two-way
- **confidence**: 82%. which calls count as a cure is a choice, and it touches what a guard is for
- **where**: blueprint, contract 20, codepath b; usecase 8
- **verdict**: best-guessed 2026-12-30, from a peer review. it amends an approved line, so the wisher is told
