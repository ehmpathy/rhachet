# F262 — no write protection is dropped, since no installed package has any

a dispute of a peer's concern (r011, i014, nitpick.3): that a link which is left as it is (F256) also leaves out the step that makes the package's files readonly, so a clone could write into `node_modules`.

- **fork**
  - (a) lift that step out of the link step, and run it at each init on every source, a modded role's too
  - (b) leave it as main has it
- **taken**: (b)
- **reachable**: no
  - main's step is skipped where the source sits within the git root: `if (!sourceIsWithinRepo) setDirectoryReadonlyExecutable(…)`, in `symlinkResourceDirectories.ts`, since #176, and `isPathWithinGitroot` reads any path below that root as such
  - `node_modules` sits within the git root. so each installed package's source does
  - measured here, `rhx mech.link.modes.probe`: 24 linked dirs of six packages, each "within the git root, in node_modules", and every file in them can be written to, 1,265 of 1,265
  - so a link that is made anew protects naught today, and one that is left alone takes naught away
- **rational**: no. it takes a source outside the git root, as by `pnpm link` to a peer checkout. such a link is made once, with the step, as on main
- **relevant**: no line of the wish, the criteria, or a constraint promises that a package's files are readonly
- **is the dispute itself sound?**
  - baseless: no, main's code and a probe
  - reckless: no. what a clone can write to is as it is today, by not a file more
  - orphaned: no. that installed packages can be written to at all is a gap on main, and is caught: `.dream/v2026_12_30.fix.an-installed-roles-files-can-be-written-to.md`
- **cascade**: none in this behavior: no line of it leans on that protection
- **rework**: clean · **revoke**: two-way
- **confidence**: 95%
- **where**: blueprint, contract 5
- **verdict**: best-guessed 2026-12-30, in reply to a peer review
