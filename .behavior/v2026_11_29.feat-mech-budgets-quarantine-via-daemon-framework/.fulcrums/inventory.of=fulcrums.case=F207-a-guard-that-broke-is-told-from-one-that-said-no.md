# F207 — a guard that broke is told from one that said no

- **amended by F244**: a guard with no gate of its own, whose `rhx` was cancelled or refused, is told by that text too
- **amended by F231**: a guard for which `rhx` finds no skill broke too
- **fork**: a guard says no by exit 2. bash ends a file it can't parse by 2 as well, and our own guards trap any crash into 2. so a typo reads as "the guard said no", and its own mend is
  denied (F198 opens only for a denial of ours). how is a broken guard known?
  - (a) by its exit alone, as F198 has it: that misses the two most common crashes
  - (b) any denial lets a mend of that guard pass: then a sound guard over its own files is no guard
  - (c) by what it says: a line that opens with `💥 MalfunctionError`, or bash's own words, `<file>: line <n>: `
- **taken**: (c), for an exit 2. any end but 0 or 2 is a crash already
- **probed**, `rhx mech.guard.crash.probe`, 2026-12-30, each one sourced and run: a syntax error, exit 2, with bash's words · an unknown command trapped into 2, with both · an
  unset name, exit 1, with bash's words · a guard that says no: neither
- **no second parse** by `bash -n`: bash has said it already, and to ask again costs 14 ms on a busy box
- **the denial stands** either way. what changes is that a mend of that guard passes
- **what is left**: a program that itself ends with 2 under `set -e`, such as `grep` on a file that is gone, prints neither. it can't be told from a guard whose last line is a
  program that says no. so it is obeyed, and the way out is a clone without that role, or a person. the brief on hooks tells an author to trap a crash and say `💥 MalfunctionError`, as ours do
- **the rung**: constrain
- **amends**: F198
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%, probed
- **where**: blueprint, contract 20, codepath b; `[i016]`; usecase 8
- **verdict**: best-guessed 2026-12-30, from a peer review
