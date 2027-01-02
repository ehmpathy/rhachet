# F158 — a hook's form is where it is declared, and an old one that ends oddly passes, as today

- **amended by F303**: a package's build refuses a plain command; one already released runs as today
- **amended by F304**: a plain command has an address, `shell://…`, and a gate; past any budget that reaches it, it is struck, and a guard denies. the third line of the table below reads as its second
- **amended by F236**: the form is written beside the installed rule, on its `#` line, and is no longer looked up by its call
- **fork 1**: F154 denies any odd end of a guard "in the new form". what is the new form?
  - (a) a hook that calls `rhx <skill>`, wherever it is declared. each published guard that does so today, `rhx route.mutate.guard`
    among them, would start to deny on a crash, on the day of the upgrade
  - (b) a hook declared under `triggs`. a role opts in as it moves the hook
- **taken**: (b). usecase 18 promises that a published hook works as before
- **what each kind of hook gets**

  | declared | calls | budget, ledger, strikes, quarantine | an end other than 0 or 2, as a guard | past its timeout, as a guard |
  |---|---|---|---|---|
  | under `triggs` | `rhx <skill>` | yes | denies | its `time.wall`: denies, struck |
  | under `hooks.onBrain` | `rhx <skill>` | yes, where someone wrote one | passes, as today | passes, as today; past a budget someone wrote: denies, struck |
  | under `hooks.onBrain` | a plain command | no: it has no address | passes, as today | passes, as today |

- **fork 2**: matrix 7 said that an old guard at its timeout denies. today it passes: the dispatcher reads a timeout as 124, and claude
  reads any code but 2 as no block. (a) deny from now on; (b) as today
- **taken**: (b). a guard that hangs on a slow box would deny every call it sees, with no quarantine to lift, since it has no address
- **how the dispatcher can tell**: the flat file has one line per entry of `triggs`, with a budget or with none. so the gate knows, and
  says so in its verdict; where a box has no gate, the dispatcher reads that line itself. the manifest gains no field, since an older
  dispatcher refuses a line with one
- **rework**: clean — one read, one branch
- **confidence**: 90%
- **where**: matrix 7; criteria 8; `[i016]`; F154; blueprint, b
- **verdict**: best-guessed 2026-12-30, from a peer review. it amends an approved line, so the wisher is told
