# inventory.of=invariant — mech budgets and quarantine

> what a reader can observe true in every scenario of this behavior. each entry: statement, baseline,
> boundary cases, break paths, demo cases. no entry names its enforcement; the blueprint and the
> code pick each one, and each proof test cites the number (`given('[i007] …')`).

the tree of every constraint, assumptions and guarantees beside these: `inventory.of=constraint._.md`.

## .axes

- **subdomain** — the part of `roles.mech` the invariant belongs to: `roles.mech.skills` and its keepers,
  `roles.mech.triggs` and its three kinds, or `roles.mech.budget` and its parts. a rule of the whole sits at
  `roles.mech`. the list and what each owns sit in `1.vision.domain._.md`

## .census

21 entries across 10 subdomains, all declared. an unconfident case names its fulcrum inside its entry. the peers:
`inventory.of=assumption._.md` (what the world keeps) and `inventory.of=guarantee._.md` (what rhachet promises at its
release boundary). where each older number went: `archive/index.of=constraints.v2026_12_29.tsv`.

two ledgers, never one: the **mech ledger** (one record per invocation, a refused one too, one per box, `[i013]`) and a stream's
**event ledger** (each event kept, once per recipient, its status, `[i018]`; one per stream, per tree).

one home per rule: which acts strike lives in `[i008]` alone, and what belongs to a skill, an entry, or a pair lives in
`[i006]` alone.

no fault ever blocks an enrollment (`[i020]`), and a fault blocks only the one who can fix it (`[i021]`).

## .entries

| subdomain | case | demo |
|---|---|---|
| `roles.mech` | `case=i001-no-mech-needs-root` | owed |
| `roles.mech` | `case=i002-every-skill-and-every-trigg-has-one-address` | owed |
| `roles.mech` | `case=i020-no-fault-ever-blocks-an-enrollment` | owed |
| `roles.mech` | `case=i021-a-fault-blocks-only-the-one-who-can-fix-it` | owed |
| `roles.mech.budget.layer` | `case=i003-an-invocation-is-capped-only-where-someone-wrote-a-cap` | `case=1`, `case=11`, `case=12` |
| `roles.mech.budget.layer` | `case=i004-a-budget-set-is-coherent` | `case=8`, `case=10`, `case=12`, `case=13`, `case=14` |
| `roles.mech.budget.layer` | `case=i005-live-invocations-fit-every-cap-above-them` | `case=10`, `case=11`, `case=14`, `case=15` |
| `roles.mech.budget.layer` | `case=i006-a-cost-lands-on-the-skill-and-the-trigg-that-ran-it` | `case=14`, `case=15` |
| `roles.mech.budget.watch` | `case=i007-a-breach-cancels-the-invocation` | `case=2`, `case=5`, `case=10` |
| `roles.mech.budget.strike` | `case=i008-a-breach-of-its-own-budget-is-one-strike` | `case=1`, `case=2`, `case=3`, `case=11` |
| `roles.mech.budget.quarantine` | `case=i009-the-third-strike-quarantines-until-a-del` | `case=3`, `case=4`, `case=8`, `case=12` |
| `roles.mech.skills.keepers` | `case=i010-naught-an-invocation-starts-outlives-it-unless-its-skill-is-a-keeper` | `case=7`, `case=10`, `case=14`, `case=19` |
| `roles.mech.triggs` | `case=i011-no-rhachet-process-lives-just-to-wait-for-a-trigg` | `case=14`, `case=15` |
| `roles.mech.triggs` | `case=i012-a-trigg-exists-exactly-while-its-role-is-carried` | `case=14`, `case=15` |
| `roles.mech.budget.ledger` | `case=i013-one-mech-ledger-record-per-invocation` | `case=1`, `case=13` |
| `roles.mech.budget.ledger` | `case=i014-rhachets-own-ledgers-stay-within-their-disk-caps` | owed |
| `roles.mech.triggs` | `case=i015-every-trigg-has-one-closed-shape` | owed |
| `roles.mech.triggs.hooks` | `case=i016-a-guard-fails-closed` | `case=5` |
| `roles.mech.triggs.socks` | `case=i017-only-you-can-post-an-event-and-a-bad-one-never-runs` | `case=15` |
| `roles.mech.triggs.socks` | `case=i018-a-kept-event-is-never-lost-nor-run-twice` | `case=15` |
| `roles.mech.triggs.socks` | `case=i019-an-event-runs-each-entry-that-matches-it` | `case=14`, `case=15` |

each entry's file is `constraints/inventory.of=invariant.subdomain=<subdomain>.case=<case>.md`.

## .gaps

- the watch's own cost per invocation is a target, not an invariant: at most 10 ms at the median (F125); the probe added 6.5 ms (F21)
- `roles.mech.budget.key`, `roles.mech.budget.report`, `roles.mech.skills` (its keepers aside), and
  `roles.mech.triggs.crons` have no invariant of their own (`1.vision.domain._.md` .gaps)
- the `[i004]` demo cells for a mod's entry are best guesses (`case=8`); criteria confirms them
- six entries owe a demo: `[i001]`, `[i002]`, `[i014]`, `[i015]`, `[i020]`, `[i021]`; each says in its file what it owes
