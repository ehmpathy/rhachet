# F271 — a hook's name ends as that hook's own time does

- **fork**: F267 hands the hook's lines over by value in the env, so a late `rhx` still knows its hook. but a daemon or a loop that a shell line leaves behind has that env for life, so its `rhx` calls, days later, print no frame and strike that hook
  - (a) leave it: a hook is quarantined for calls that were never its own
  - (b) the private dir gone means a call: F267 was made since that is wrong for one that starts just after
  - (c) the name counts for a span
- **taken**: (c). beside the dir's path is when the hook began, in ns since boot. an `rhx` that starts later than that hook's timeout after it, `hookFloor` at least, is a call, frame and all
  - one reader, `getOneHookOfCaller`, for `execMechRun` and `invokeRun`, so the frame and the strike never differ
  - while that dir is there and the shell it names is alive, by its pid and its start ticks, the `rhx` is the hook's, and no clock is asked. `/proc/uptime` counts a box's sleep and a hook's timeout doesn't, so a guard that a sleep cut in two would else be read as a call, and the frame ahead of its json would make a denial an allow
  - this is the one moment that is passed anywhere, against F184. so both sides, the dispatcher in bash and the reader in node, take it from `/proc/uptime`, and no other clock
- **the rung**: constrain. to eliminate it is (b), which F267 showed wrong; naught extant says how old a name is
- **what it costs**: an `rhx` that such a daemon runs within that span is still the hook's. it is a few seconds or minutes, once per hook call
- **amends**: F184, F246, F267
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%
- **where**: blueprint, contracts 11 and 20, codepath b
- **verdict**: best-guessed 2026-12-30, from a peer review
