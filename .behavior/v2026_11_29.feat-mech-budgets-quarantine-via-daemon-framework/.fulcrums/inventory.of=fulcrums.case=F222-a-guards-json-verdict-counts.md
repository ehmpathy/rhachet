# F222 — a guard's json verdict counts, by an `rhx` call too

- **amended by F291**: a `keeper` on such a skill is no fault; only the guard's own runs don't read it
- **amended by F287**: where a guard runs, no `keeper` word is read, so one declared under `hooks.onBrain`, which the compile can't see, is safe too
- **amended by F253**: an `rhx` inside a hook with no gate prints no frame of its own on stdout, so its json is read too
- **fork**: a guard may end with 0 and print a json verdict: `ask`, or `deny`. `hooks.dispatch.sh` puts the frame of an `rhx` skill ahead of its output, at lines 439 and 440, and then looks for json
  only where the output starts with `{`, at 472. so a guard that moves to an `rhx` call, as init tells it to, has its `ask` read as an allow. the mechanic's `check-permissions` is one
- **taken**: the verdict is read from the guard's own output, before a frame is put on it. where that is a json verdict it goes on with no frame, since claude reads it whole. in both forms, since
  that is one read, and what an old-form guard of that kind wrote was never obeyed
- **"0 allows"** reads: 0 allows, unless its output asks or denies
- **a cure lifts one denial alone**: where `mech cures` turns a broken guard's denial into an allow, a peer's `ask` or `deny` still counts
- **a guard is no keeper.** a keeper's output goes by the journal, which may drop words (F214), and a verdict that was dropped reads as an allow. so `keeper` on a skill that a guard calls is
  `ignored`, named, and the guard stays: let it call the keeper instead
- **the rung**: constrain
- **amends**: F154
- **rework**: clean · **revoke**: two-way
- **confidence**: 95%, read in the code
- **where**: blueprint, contracts 5, 8, and 20, codepath b; `[i016]`, `[g008]`; usecase 8
- **verdict**: best-guessed 2026-12-30, from a peer review
