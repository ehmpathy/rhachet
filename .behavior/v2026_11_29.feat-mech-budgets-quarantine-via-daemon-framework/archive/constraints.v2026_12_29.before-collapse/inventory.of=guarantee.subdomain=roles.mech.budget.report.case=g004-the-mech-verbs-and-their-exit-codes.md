# g004 — the mech verbs and their exit codes

## .promise

`rhx roles mech cost`, `quarantine get`, `quarantine set`, `quarantine del`, `statistics`, and `ledger` exist with
their documented flags. `quarantine get|set|del` pick by `--skill`, `--trigg` (an address, or `call`), and `--clone
@:<clone>`, in any mix; one left out means all. `set` needs `--skill` or `--trigg`, and takes `--reason '<why>'`.
`statistics --by skill|trigg|clone|role`; `ledger` and `statistics` take `--since` as an `IsoDuration`
(`--since PT24H`, `--since P7D`). `rhx roles cost` shows a role's boot and its mechs; `rhx roles boot cost` and
`rhx roles mech cost` show one half each. `quarantine del` is plan by default and lifts only with `--mode apply`.
any actor may run it, or `set`, a clone included; `get` and `del` always pass a quarantined guard; a `del` lifts at
once and clears the strikes. `del --skill x`
lifts all of x; a `del` inside a wider quarantine lifts naught, exits 2, and names the wider one (`[i005]`, F105). each verb exits 0 on success, 1 on a malfunction, 2 on a constraint.

## .exclusions

- the treestruct text of each verb's stdout; a machine reader uses `--output json` instead
- the column order and the sort of `statistics`

## .proof

an acceptance test per verb, with a snapshot of its stdout and an assertion of its exit code
