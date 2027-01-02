# F232 — no stop tells of a leak before its first strike

- **amended 2026-12-30, by a peer review**: where a hook leaked, the message says to run `rhx init` after the mod, since the dispatcher reads from the last compile which hooks have a box
- **amended by F238**: where that first strike is on a hook, a cron, or a sock, the next stop is what says so
- **fork**: F219 had each stop name a skill that was seen to leave a process, once a budget reached it. F228 then tied that to the code that leaked, by a hash of the role's `skills/`. but a published skill is often one line that calls
  its package's `dist/`, so a mended one is still told of, for a week. how is that cured?
  - (a) hash more: the package's name and version, and, for a skill of this repo, whatever code it calls, which no one can know
  - (b) a verb by which a clone says "mended"
  - (c) take the early word away, with its file and its hash
- **taken**: (c). F219 and F228 are withdrawn. the last two rounds each found a fault in this one part, the second in the cure of the first. it was a courtesy: no strike, kill, or status rested on it
- **what a person or a clone still has**, all of it there before F219:
  - `rhx roles mech cost` marks each skill that left a process, which program, and prints the mod, for whoever is about to write `.agent/budget.mech.yml`
  - the first run that a budget reaches ends that process and says so at once: mend it, or the mod to write where it is meant to live on. two strikes are left by then
  - `left`, in each run's record
- **what is lost**: the first such daemon after that file is written is ended with no word before it. the word comes with it, and one mod brings it back
- **the rung**: eliminate
- **amends**: F208; withdraws F219, F228; demo `case=13` [t5]; usecases 14 and 18
- **rework**: clean · **revoke**: two-way
- **confidence**: 87%
- **where**: blueprint, contract 16 and 17, codepaths a, b, f
- **verdict**: best-guessed 2026-12-30, from a peer review
