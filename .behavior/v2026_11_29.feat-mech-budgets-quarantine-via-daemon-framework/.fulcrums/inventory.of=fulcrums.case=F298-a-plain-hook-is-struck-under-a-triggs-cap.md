# F298 — a hook that is a plain command is struck and quarantined under a trigg's cap

- **superseded by F304**: such a hook has a gate as any other, so each key reaches it, and the watchdog strikes no one. its name, below, stays
- **fork**: 21 of the 27 hooks installed in this repo call no `rhx` skill: `bash …/x.sh`, `node -e …`. a repo caps `hook://brain.onTalk` (F296), and the one hook there is such a one. does the cap reach it?
- **taken**: yes, ruled by the wisher: the dispatcher starts those commands too, so it can end, strike, and refuse them. only the name differs
- **its name**, one more line of `[i002]`: `shell://repo=<repo>/role=<role>/file=<path below the role's dir>`; where the command runs no file of its role, as `node -e …`, `shell://repo=<repo>/role=<role>/call=<call8>`, a hash of the command, with the command printed beside it. each flag that takes a skill's address takes this one too
- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | which limit | the repo's cap of that trigg alone, and only its `time.wall`. no role's budget, no other key | no role wrote one for it, and a clock is all the dispatcher has with no gate |
  | who ends it | the dispatcher's own watchdog, at the lower of that cap and the hook's `timeout`; the cap to the millisecond | it is there already |
  | past the cap | ended, one strike, told at the next stop. the third quarantines that command, on that trigg, in that worktree | as any hook |
  | past its own `timeout`, where that is shorter | as today: ended, unstruck | its role wrote no budget |
  | what it leaves in the background | goes on, as today | a plain command has no way to say it is a keeper |
  | a guard | ended by the cap, or quarantined: denies, and names the `del` that passes. at its own `timeout`: passes, as today (F158) | someone wrote that cap |
  | a quarantine by hand | reaches it too | one check, by a marker file |
  | an `rhx <skill>` inside a wider shell line | keeps its own gate, budget, and name; the cap is on the line around it as well, and each is struck for its own breach alone | a line that sleeps before its `rhx` is slow all the same |

- **where the cap is read**: the flat file has one more `run` line per capped trigg, for `shell://*`, with that one figure. `mech.gate pipes` prints it as it makes an event's pipes, since it looks at the sources as each gate does. so bash reads no flat file, and a cap binds at the next event
- **on a box with no gate** the cap can't be read, so such a hook has its `timeout` alone; a marker still refuses it
- **the rung**: reuse, of the watchdog, the marker check, and the settler that a box with no gate has. the address is the one add
- **amends**: F143, F158: such a hook has an address now
- **rework**: clean · **revoke**: two-way
- **confidence**: 88%
- **where**: vision, point 1; `[i002]`, `[i003]`, `[i009]`; blueprint, contracts 7, 8, 10, codepath b; usecases 2, 8; matrix 7; `case=5`
- **verdict**: that it is struck and quarantined, ruled 2026-12-30; the table best-guessed
