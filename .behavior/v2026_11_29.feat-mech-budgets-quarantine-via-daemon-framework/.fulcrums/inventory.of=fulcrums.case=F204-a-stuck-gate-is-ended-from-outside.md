# F204 — a stuck gate is ended from outside

- **fork**: both clocks of a hook run in its gate. a gate that is alive but stuck reads no clock, so the dispatcher waits on it past claude's own limit, and a
  peer's denial is lost. who ends it?
  - (a) a deadline on each read, in the dispatcher: a second way for a run to be over, beside "the gate died"
  - (b) one watchdog per event, a child of the dispatcher: at the end of the span it ends, by SIGKILL, each gate still there. its pipe closes, and
    what follows is what follows any dead gate, `lost`
- **taken**: (b). a stuck gate becomes a dead one, and the way for a dead one is there already
- **when**: `hookWordsWait`, 1 s, past `--within`. so a gate that is well always speaks first
- **what got it stuck**: `memory.max`, written below what is in use. the kernel ends runs inside that write. so a child of the gate writes a sum's cap, and the gate waits only
  till the new figure is read back
- **probed**, `rhx mech.stuck.probe`, 2026-12-30, 8 runs of 128 MiB under a new cap of 64: the figure is in force after 6 ms, the write returns after 118 ms. a gate under
  `kill -STOP`: its reader wakes as it is ended
- **found by that probe**: where the writer itself is ended mid-write, the figure stays, but the runs past it are not ended till one of them asks for more. so the
  gate waits for that child before it exits, since a unit that ends takes along whatever is left in it; and a start that finds more in use than the cap allows writes it again
- **the rung**: reuse, of the way a dead gate goes
- **amends**: F168, F196
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%, probed
- **where**: blueprint, contracts 14, 18, and 20, codepath b; `[i016]`
- **verdict**: best-guessed 2026-12-30, from a peer review
