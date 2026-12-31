# F250 — hooks are never left out

- **fork**: `rhx init --mechs -crons` takes a kind away, remembers it, and no stop speaks of it (F217). naught says what `--mechs -hooks` does. by the same words one command would take each guard away for good, in silence
  - (a) allow it, and have each stop say so
  - (b) refuse it, exit 2: an init in a `prepare` would then fail an install, which none may (`[i020]`)
  - (c) leave the hooks be: do the rest, say so in one line, exit 0
- **taken**: (c). `-hooks` is read and not followed: "hooks stay: a guard goes with its role, or with its entry in that role's mech.yml". what the other minuses in that same call name is still left out. so `units.left-out` can only have `crons` and `socks`
- **the rung**: disown
- **amends**: F59, F217
- **rework**: clean · **revoke**: two-way
- **confidence**: 89%
- **where**: blueprint, contract 13, codepath f; usecase 9
- **verdict**: best-guessed 2026-12-30, from a peer review
