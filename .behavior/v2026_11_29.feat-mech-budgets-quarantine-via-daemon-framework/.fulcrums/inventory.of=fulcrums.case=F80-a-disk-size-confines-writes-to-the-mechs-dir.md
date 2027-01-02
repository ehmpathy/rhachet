# F80 — a declared `iron.disk.size` confines writes to the mech's dir

- **amended by F322**: declared, that is, by the skill's or the entry's own budget; no default and no maximum confines

- **fork**: a size cap needs a bounded place to count. may a mech with `iron.disk.size` still write
  anywhere the os user can? (a) yes: the size counts only its own dir, and writes elsewhere go
  uncounted; (b) no: a declared size confines every write to the mech's own dir, and
  `iron.disk.size: 'B 0'` forbids writes outright; (c) a separate key picks the scope
  (`iron.disk.scope: none | own | any`)
- **taken**: (b). a size cap on a dir the mech can step out of is a lie: a ledger that writes to
  `~/` grows past "5 GiB" and no breach fires. one key says both "where" and "how much":
  - "it does not use disk" → `iron.disk.size: 'B 0'`
  - "it uses disk, but only its dir, at most X" → `iron.disk.size: 'GiB 5'`
  - key absent → unconfined, as today
- **which dir**: F85
- **the mechanism, probed** (`rhx mech.disk.probe`, the commander's box, 2026-12-28, 50 starts each):

  | option | here | cost per start |
  |---|---|---|
  | landlock | every write, append, truncate, remove, and move outside the dir denied, from a detached child too; reads, git, and node unaffected | under 0.1 ms |
  | bwrap (a mount namespace) | does not start: ubuntu's apparmor refuses a user namespace without root | — |
  | `systemd-run --user` with `ProtectSystem=strict` | starts, confines naught, and says naught: every write outside landed | +38 ms |
  | a second os user per role | not probed: needs root to create, and breaks git and file ownership | — |
  | watch the writes and cancel after (inotify, `/proc/<pid>/fd`) | not probed: after the fact, and lossy | — |

  landlock is the one that enforces before the write, with no root
- **the helper**: node cannot make the call itself. a ~16 kb native helper restricts itself, then
  execs the mech. it ships prebuilt per arch in rhachet's package, or as a dependency; the pick is
  the blueprint's
- **writable besides its dir**: its own tmp dir (passed as `TMPDIR`) and `/dev/null`
- **cost**: a skill whose job is to edit the repo (a commit, a codegen) cannot declare a disk size;
  it leaves the key absent. a run it starts is confined with it (F86)
- **why not (a)**: the cap would measure a part and claim the whole
- **why not (c)**: two keys that must agree; `scope: any` with a `size` is the lie of (a) again
- **rework**: clean — no code yet; one entry in the key walk and the keep and skill catalogs
- **confidence**: 90% — confinement is ruled; landlock is the only candidate the probe left
- **where**: `1.vision.domain.subdomain=budget.key.md`; `1.vision.yield.md`; `a004`
- **verdict**: confinement ruled 2026-12-28 (S105); landlock ruled the same day (S106)
