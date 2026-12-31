# F160 — the dispatcher starts each hook's gate as its own child, and the rule waits for its word

- **fork**: who starts the gate that watches a sourced hook?
  - (a) the rule's own subshell: it calls the gate, which forks a watcher that no one waits on. the dispatcher waits on the rule alone,
    so a verdict may land after the merge, and a gate that dies is seen by no one
  - (b) the dispatcher: it starts the rule's subshell, which blocks on a pipe, then the gate, which puts that subshell in its node and
    says `go`. it waits on the gate first, then on the rule
- **taken**: (b)
- **probed**, `rhx mech.gate.life.probe`, 2026-12-30, on a box at load 6:

  | case | outcome |
  |---|---|
  | one rule | 3.1 ms with no gate, 10.5 ms with one |
  | ten at once | 8.4 ms with none, 22.0 ms with one each |
  | a rule that exits 7 | exit 7 |
  | past its wall of 250 ms | ended, verdict there as the dispatcher reads it, at 263 ms |
  | a gate that never came up | no verdict; the rule is ended, unrun, at 17 ms; no hang |
  | a gate ended by `kill -9` | no verdict; the dispatcher ends the rule and what is left in the node |
  | the dispatcher ended by `kill -9` | the gate sees it, and ends the run |

- **no verdict means `lost`**: a plain hook is skipped, a guard denies, no one is struck
- **what it costs**: about 7 ms for an event with one hook, 14 ms for one with ten. half of the first is one `mkfifo` process; the gate
  binary can make those pipes itself, which starts faster. `gate.cost` bounds it at 10 ms for one
- **rework**: clean — one block of the dispatcher
- **confidence**: 92%, probed
- **where**: F135; `[i007]`, `[i016]`; blueprint, b and contracts 8 and 20
- **verdict**: best-guessed 2026-12-30, from a peer review. amended by F167: `lost` only past `go`; before it, the rule runs unwatched
