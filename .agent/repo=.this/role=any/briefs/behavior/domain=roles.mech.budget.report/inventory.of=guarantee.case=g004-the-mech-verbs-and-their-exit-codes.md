# g004 — the mech verbs and their exit codes

## .promise

under `rhx roles mech`:

| verb | flags |
|---|---|
| `cost` | `--role`, `--skill`, `--trigg`, to see one alone; `--since <IsoDuration>`, `P7D` where left out; `--scope tree\|grove` |
| `quarantine get` | `--skill`, `--trigg`, `--clone`, in any mix; one left out means all. `--scope tree\|grove`: this worktree, the default, or every one on the box |
| `quarantine set` | the same, with `--skill` or `--trigg` required, `--reason '<why>'`, and `--mode plan\|apply` |
| `quarantine del` | as `quarantine get`, and `--mode plan\|apply` |
| `quarantine snooze` | `--skill`, `--trigg`, at least one; `--for <IsoDuration>`, `PT15M` where left out, `PT30M` at most; `--reason '<who is on it>'`, required |
| `statistics` | `--by skill\|trigg\|clone\|role`, `skill` where left out; `--since <IsoDuration>`, `PT24H` where left out; `--scope tree\|grove` |
| `ledger` | `--skill`, `--trigg`, `--clone`, `--cause <word>`, in any mix; `--since <IsoDuration>`, `PT1H` where left out; `--follow`; `--scope tree\|grove`. or `--invocation <invocation>`, with none of the picks beside it: exit 2 |

- each verb takes `--output tree\|json`, `tree` where left out
- `--trigg` takes an address, or `call`; `--clone` takes `@:<clone>`
- `cost`, `statistics`, and `ledger` read this worktree; `--scope grove` reads every worktree on the box. in a fresh
  worktree `cost` says it has no figures, and names `--scope grove`
- `ledger --invocation <invocation>` prints one invocation's record, wherever on the box it ran, and then what it wrote; where none of its words were kept it says why that may be, exit 0. no such invocation: exit 2 (F221)
- `rhx roles skills keepers get` lists each keeper, its reason, and what it uses against its limits; `del --skill <s>` ends
  its kept process
- `quarantine set` and `quarantine del` plan by default, and act only with `--mode apply`. any actor may run either, a
  clone included. what a `del` does: `[i009]`
- `quarantine snooze` acts at once, and any actor may run it. it quiets the stops of this worktree for that quarantine till `--for` is over; the skill is refused as ever, and a boot and `quarantine get` say who snoozed it, till when, and the reason. a longer `--for`, no `--reason`, or none there to snooze: exit 2 (F300)
- `rhx roles cost` shows a role's boot and its mechs; `rhx roles boot cost` and `rhx roles mech cost` show one half each; the whole equals its two halves, and a hook that runs `roles cost --all --when
  hook.onStop` still checks the boot
- each verb exits 0 on success, 1 on a malfunction, 2 on a constraint

## .exclusions

- the treestruct text of each verb's stdout; a machine reader uses `--output json` instead
- the column order and the sort of `statistics`

## .proof

an acceptance test per verb, with a snapshot of its stdout and an assertion of its exit code
