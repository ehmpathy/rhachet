# F87 — a keep starts through rhachet

- **amended by F335**: a keeper takes no disk key in this work, so it has no write helper either
- **amended by F324**, since superseded: a disk breach ends the whole box, its run over or not, and is struck once

- **fork**: landlock and the write counter go on only as a process starts. how does a keep get them?
  (a) a launcher leaves a process, rhachet adopts it at the launcher's exit, and disk keys are refused
  on a keep; (b) a launcher starts its keep through a command of its own; (c) a keep is declared by its
  `invoke`, and `rhx <that invoke>` starts it
- **taken**: (c), ruled by the wisher (S108, S109):

  ```sh
  rhx dev.server
  ```

  rhachet reads the declaration, sees that this invoke is a keep's, and starts it as one
- **what follows**
  - the keep starts in its own node, with every limit on from the first instant, disk keys included.
    `rhx` names it and returns at once. a run that calls it pays naught for it
  - no pattern checks the process: rhachet started it, so it knows what it is. the keep's `what` goes
  - any process a run leaves at its exit is an orphan: killed, struck
  - a hook or a cron may invoke a keep by its own `invoke`, with no wrapper skill
  - a keep that declares a disk key has one write helper, which starts and ends with it: asleep
    between writes, never waits on a clock or a feed. it waits for no trigg, so `[i011]` stands. if it dies,
    the keep ends too, so no write lands uncounted
- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | the keep already lives | no copy starts; exit 0, the live one named; no strike | a start is idempotent, as a repeat `set` is (F54). two callers that race get one copy (closes F68) |
  | params | they are part of the match, whole: `dev.server --app web` and `dev.server --app admin` are two keeps, each declared | one skill may serve two apps |
  | the skill, called with params no keep declares | a plain run of the skill | `rhx dev.server --help` must still print and exit |
  | who may start one | any run, any trigger, any human; `allow.keep` goes | the keep is declared, budgeted, and named at boot; a list of its callers guards naught more |
  | a sock that invokes a keep | refused at `rhx init` | an event needs a run to read it |
  | a keep called from a run under `iron.disk.size` | refused at the call, exit 2 | the keep would be confined to its caller's dir for life (F86) |
  | the keep is quarantined, or its role's `budget.sum` is full | refused, exit 2, unstruck | not the caller's fault |

- **to settle at the blueprint**
  - a keep with no disk key has no live watcher, so a ram breach the kernel ends is struck at the next
    read: a start, a boot, a stop
  - where a keep's stdout goes, and how an author runs one in the foreground to debug it
- **rework**: clean — no keep exists yet
- **confidence**: 95% for the start; 80% for the table
- **where**: `[i008]`, `[i006]`, `[i005]`, `[i010]`, `[i011]`; `case=7`, `case=14`, `case=15`; the keep
  catalog; q34, q35
- **supersedes**: F29, F68; F27 and F33 in part
- **verdict**: ruled 2026-12-28 (S108, S109); the table best-guessed
- **superseded** (S153): a keeper is a skill, not a trigg (F112). the skill is written as any shell command is and
  exits; a second call runs it again, so it finds what is already up. a kept process lands in the keeper's box, with
  no `rhx` start of its own
