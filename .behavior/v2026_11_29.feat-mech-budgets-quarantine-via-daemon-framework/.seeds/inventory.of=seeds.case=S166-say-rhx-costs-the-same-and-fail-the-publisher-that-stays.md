# S166 — say that `rhx` costs the same, and fail the publisher that stays

## .said

2026-12-30, on "inside a hook, `rhx <skill>` does not start rhx: the dispatcher runs the skill's file straight in bash, as it
does for `bash <file>`":

> oh. then maybe we say that? and failfast to force publishers to migrate?

## .settled

- our docs say it: a hook that calls `rhx <skill>` costs what `bash <file>` costs
- a role's own build refuses a hook that is a plain command, and names the move. no consumer's init, enroll, or boot ever does

## .landed

- measured 2026-12-30, by `rhx hooks.dispatch.kinds.probe --runs 40`, one no-op hook at load 9.7: `bash <file>` 62.4 ms median,
  `rhx <skill>` 62.0 ms, a true rhx start 282.4 ms
- F303, `[g008]`, the vision's point 0, usecases 8 and 16, blueprint codepath g, the hook catalog, `howto.declare-a-mech.md`, `define.who-a-fault-blocks.md`
- S164's full set for plain commands goes in all the same (F304): published ones stay in use till each role's next release
