# F267 — an `rhx` that starts after its hook is over still knows which hook it was of

- **amended by F271**: the name counts for as long as that hook's own time lasts
- **fork**: F254 gives an `rhx` inside a hook a private dir, with the hook's manifest lines in a file there, and F263 has the dispatcher remove that dir as it exits. a hook that ends in `rhx … &` may start its `rhx` just after, finds no dir, and runs as a direct call. so it strikes on `call`,
  and a skill a person types is quarantined for what a hook did
  - (a) leave the dir till the next event: a dir with no owner, and one more file to clean up
  - (b) hand the lines over by value, in the env, beside the dir's path
- **taken**: (b). `RHACHET_MECH_HOOK` has the dir's path on its first line and that hook's manifest lines below it. the `rule` file goes
  - a dir that isn't there any more means the hook ended well before: the run is that hook's still, on record under its trigg, and goes on to its own end (F259)
- **the rung**: eliminate, of a file that could be gone before its reader came
- **what it costs**: the env of each such hook is longer by a few hundred bytes
- **amends**: F246, F254, F263
- **rework**: clean · **revoke**: two-way
- **confidence**: 93%
- **where**: blueprint, contracts 11 and 20, codepath b
- **verdict**: best-guessed 2026-12-30, from a peer review
