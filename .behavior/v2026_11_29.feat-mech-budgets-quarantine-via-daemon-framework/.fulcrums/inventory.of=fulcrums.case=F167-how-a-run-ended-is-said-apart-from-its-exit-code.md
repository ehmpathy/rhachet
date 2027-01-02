# F167 — how a run ended is said apart from its exit code, and a gate that never began leaves the run to go on

- **amended by F326**: to `rhx` and to a wake that descriptor is the gate's own stderr, in named pieces
- **fork 1**: a skill may itself exit 2, or 124. how does a caller know a refusal from that?
  - (a) by the exit code alone: a full skill would mark a sound event `failed`, for good
  - (b) other codes for ours: a skill may use any code, and a person already knows 2 and 124
  - (c) the gate says it in words, on a descriptor of its own, and each caller reads those words alone
- **taken**: (c). one shape, `MechRunOutcome`, for a call, a tick, an event, and a hook
- **fork 2**: only a parent can read an exit code, and a hook's rule is the dispatcher's child. how does its record get one?
  - **taken**: the gate says `ended`, the dispatcher reads the code and sends it back on the gate's stdin, then the gate writes the record
- **fork 3**: a gate ends before it said `go`. is that `lost`?
  - (a) yes: on a box whose gate can't start, each guard denies each call, and a clone can't even run `rhx init`
  - (b) no: naught of the rule ran, so it runs as on a box with no gate, `unwatched`, its marker checked first
- **taken**: (b). past `go` it is `lost`, as in F160: a guard under `triggs` denies, an old one passes, as today
- **probed**, 2026-12-30

  | what | outcome | by |
  |---|---|---|
  | a rule that exits 7 | its record says 7 | `rhx mech.gate.life.probe` |
  | a gate that never came up | the rule runs, exit 7, at 10 ms | the same |
  | a gate ended by `kill -9` past `go` | `lost`, the rule ended | the same |
  | one rule, ten at once | 3.2 → 11.3 ms · 7.8 → 25.6 ms, at load 9; three pipes per rule, made by `mkfifo` | the same |
  | a verdict on a pipe, by `spawnSync` | node reads it; **bun reads `null`** | `rhx mech.verdict.probe` |
  | a verdict in a file, by its descriptor | node and bun both read it | the same |

- so `start` writes to a file that `execMechRun` opened, and `join` to a pipe
- **rework**: clean — one shape, one reader
- **confidence**: 93%, probed
- **where**: blueprint, contracts 8, 9, and 20; `[i016]`, `[i018]`, `[i020]`
- **amends**: F160, whose "no verdict means `lost`" is true only past `go`
- **verdict**: best-guessed 2026-12-30, from a peer review
