# F59 — init installs every trigger kind by default

- **amended by F250**: `--mechs -hooks` drops no hook; it says so, exit 0
- **amended by F217**: a kind that is dropped by a delta is remembered, and an enroll or an exit leaves it out too
- **amended by F225**: the older `--hooks` is still taken, with a notice, so no `prepare` breaks; and a dropped kind comes back only by an init that names it

- **fork**: how `rhx init` names which trigger kinds it installs. (a) one opt-in flag per kind:
  `--hooks --crons --socks`; (b) one `--mechs` flag, every kind by default, a delta to drop one:
  `--mechs -hooks`, `--mechs -crons,-socks`
- **taken**: (b), ruled by the wisher. `--mechs` defaults to `hooks,crons,socks`; the bare
  `rhx init` installs all three. the delta form mirrors `--roles`: space and comma forms both
  parse (`rule.require.roles-flag-dual-format`)
- **sub-guesses**:
  - a positive list names the exact set: `--mechs hooks` installs hooks alone. a list that mixes a
    positive and a `-` term is refused, exit 2, as `--roles` refuses it (80%)
  - a box with no `systemd --user` (a container, ci): `rhx init` installs hooks, names crons and socks as
    skipped, with the reason and the fix, and exits 0, whether `--mechs` is the default or explicit. an init
    is never failed by what the box lacks (`[i020]`; was exit 2 for the explicit form)
  - the old flags: `--hooks` ships today in every consumer's `prepare` command, so it is refused
    with a `ConstraintError` that names `rhx init` (the default now covers it), never dropped in
    silence (`define.invariant.an-unknown-flag-is-refused-never-dropped`). a deprecation window
    that accepts it with a notice is the clean alternative (60%)
  - `--mechs` never governs skills or keeps: a skill installs with its role's render, a keep is
    started at runtime, by `<its invoke>` (F87). only triggers install (90%)
- **rework**: clean — a flag name across the vision, the cases, and the briefs; no caller is built.
  the shipped `--hooks` is the one dirty edge, and it waits on the sub-guess above
- **confidence**: 85% — the shape is ruled; the ci default and the old-flag policy are best guesses
- **where**: the vision; `case=6`, `case=14`, `case=15`, `case=16`, `case=_`; `i012`,
  `g006`, `a003`; the root catalog and the hook, cron, and sock catalogs; the views
- **verdict**: shape ruled 2026-12-04 — (b); the sub-guesses await criteria
