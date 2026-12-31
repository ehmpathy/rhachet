# F275 — a package that isn't installed is cured by this repo's install, and a guard lets it pass

- **amended by F274**: the same call passes a guard that broke, too, while `actors.yml` takes an actor from a package that isn't installed
- **fork**: each role that can't be read says "run `rhx init`". where its package isn't in `node_modules` at all, as after a checkout, an init has naught to link. and a guard over every tool of that role denies the one command that would cure it
  - (a) have the init install packages: it would write a lock file and use the network, unasked
  - (b) name this repo's own install as the fix, and let that call past a guard whose package isn't there
- **taken**: (b)
  - the command is `pnpm install` or `npm install`, by main's own `detectPackageManager`, which reads the lock file
  - `isMechCureCall` lets that whole call pass, with no other word in it, and only for a guard whose role's package isn't installed. with a package's name, or `&& …`, it is denied
- **the rung**: reuse, of `detectPackageManager` and of the cure calls (F198)
- **what it costs**: a repo's own `prepare` runs past that guard. it is the repo's own code, and the guard can't run anyhow
- **amends**: F198, F252
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%
- **where**: blueprint, contracts 5 and 16, and the table of cure calls; usecase 15; `[i020]`
- **verdict**: best-guessed 2026-12-30, from a peer review
