# inventory.of=invariant — mech budgets and quarantine

> what a reader can observe true in every scenario of this behavior. each entry: statement, baseline,
> boundary cases, break paths, demo cases. no entry names its enforcement; the blueprint and the
> code pick each one, and each proof test cites the id (`given('[i001] …')`).

## .axes

- **subdomain** — the part of `roles.mech` the invariant belongs to: `roles.mech.skills` and its keepers
  (`roles.mech.skills.keepers`), `roles.mech.triggs` and its three kinds (`roles.mech.triggs.socks`), or
  `roles.mech.budget` and its parts (`roles.mech.budget.watch`). a rule of the whole sits at `roles.mech`. the list and
  what each owns sit in `1.vision.domain._.md`

## .census

25 entries across 11 subdomains, all declared. an unconfident case names its fulcrum inside its
entry. the peers: `inventory.of=assumption._.md` (what the world keeps) and
`inventory.of=guarantee._.md` (what rhachet promises at its release boundary). the set before
consolidation, and where each old id went, sit in
`archive/constraints.v2026_12_10.before-consolidation/` (`index.of=old-to-new.md`).

two ledgers, never one: the **run ledger** (one record per run or refusal, per repo clone, `[i015]`)
and a sock copy's **event ledger** (each event kept, its status, `[i018]`, `[i019]`).

one home per rule: which acts strike lives in `[i002]` alone; `[i010]` and `[i011]` cite it.
`[i003]` and `[i008]` cover every run that starts through `rhx`, a hook, a cron, or a sock; a run by path from a shell
outside any run is the declared gap (F75). a run that no budget reaches is measured and never struck (`[i008]`).

a fault of a role never blocks an enrollment: `rhx init`, `rhx enroll`, and a brain's boot exit 0, the broken entry is
skipped whole and named with its fix, and the stop names it until it is fixed (`rule.forbid.blocks-on-enrollment`).
a compiled role's author meets the refusal in its build (`rhx repo introspect`); a `repo=.this` role's author meets it
in the stop.

## .entries

| subdomain | case | demo |
|---|---|---|
| `roles.mech.budget.watch` | `case=i001-a-breach-cancels-the-run` | `case=2`, `case=5`, `case=10` |
| `roles.mech.budget.strike` | `case=i002-a-breach-of-its-own-budget-is-one-strike` | `case=2`, `case=3`, `case=11` |
| `roles.mech.budget.strike` | `case=i003-the-strike-at-the-count-quarantines` | `case=3`, `case=4`, `case=12` |
| `roles.mech.budget.quarantine` | `case=i004-a-quarantine-spans-every-worktree-of-one-clone` | `case=4`, `case=8` |
| `roles.mech.budget.quarantine` | `case=i005-a-quarantine-lifts-only-by-a-del` | `case=8` |
| `roles.mech.triggs.hooks` | `case=i006-a-safety-hook-fails-closed` | `case=5` |
| `roles.mech.budget.layer` | `case=i007-a-budget-hits-the-mech-that-ran` | `case=14`, `case=15` |
| `roles.mech.budget.layer` | `case=i008-every-run-is-measured-and-a-budget-caps-what-it-reaches` | `case=1`, `case=11` |
| `roles.mech.budget.layer` | `case=i009-a-budget-set-is-coherent` | `case=8`, `case=10`, `case=12`, `case=14` |
| `roles.mech.budget.layer` | `case=i010-live-runs-of-a-role-and-a-repo-stay-within-their-caps` | `case=11` |
| `roles.mech.budget.key.proc` | `case=i011-live-runs-of-one-mech-stay-within-proc-width` | `case=10`, `case=11`, `case=14`, `case=15` |
| `roles.mech.skills.keepers` | `case=i012-naught-a-run-starts-outlives-it-unless-declared` | `case=7`, `case=10`, `case=14`, `case=19` |
| `roles.mech.triggs` | `case=i013-no-process-of-rhachet-lives-between-runs` | `case=14`, `case=15` |
| `roles.mech.triggs` | `case=i014-a-trigg-and-a-sock-copy-exist-exactly-while-their-role-is-carried` | `case=14`, `case=15` |
| `roles.mech.budget.ledger` | `case=i015-one-run-ledger-record-per-run-and-refusal` | `case=1`, `case=13` |
| `roles.mech.triggs.socks` | `case=i016-only-the-boxs-own-user-reaches-a-sock` | `case=15` |
| `roles.mech.triggs.socks` | `case=i017-only-a-sound-event-starts-a-run-and-its-body-is-data` | `case=15` |
| `roles.mech.triggs.socks` | `case=i018-a-kept-event-is-never-lost` | `case=15` |
| `roles.mech.triggs.socks` | `case=i019-an-exid-is-a-repeat-exactly-while-the-event-ledger-records-it` | `case=15` |
| `roles.mech.triggs.socks` | `case=i020-an-event-runs-each-sock-of-its-source-that-matches-it` | `case=14`, `case=15` |
| `roles.mech.budget.ledger` | `case=i021-rhachets-own-ledgers-stay-within-their-disk-caps` | owed |
| `roles.mech.budget.layer` | `case=i022-every-quantity-names-its-unit` | `case=10`, `case=13`, `case=15` |
| `roles.mech` | `case=i023-no-mech-needs-root` | owed |
| `roles.mech.triggs` | `case=i024-every-trigg-has-one-closed-shape` | owed |
| `roles.mech` | `case=i025-every-skill-and-every-trigg-has-one-address` | owed |

each entry's file is `constraints/inventory.of=invariant.subdomain=<subdomain>.case=<case>.md`.

## .gaps

- the watch's own cost per run is a target, not an invariant: set at criteria from the probe
  (+6.5 ms per run, F21)
- `roles.mech.budget.key.time`, `roles.mech.budget.report`, `roles.mech.skills` (its keepers aside), and
  `roles.mech.triggs.crons` have no invariant of their own (`1.vision.domain._.md` .gaps)
- the `[i009]` demo cells for a mod's entry are best guesses (`case=8`); criteria confirms them
- `[i021]` has no demo yet: a refusal storm against a capped run ledger; its cap values are set at
  criteria (F84)
- `[i023]` has no demo yet: a cap this box cannot enforce, its entry skipped and named at `rhx init`, which exits 0
- `[i024]` has no demo yet: one refusal per key outside the five of a trigg
- `[i025]` has no demo yet: `rhx get` of each kind, and one breach whose reports print the same two addresses