# domain.term: spread

term.chosen   = spread
term.kind     = verb          # and the noun: the time an invocation was spread
term.boundary = mech.budget
term.status   = DECLARED
term.synonyms.forbidden:
- throttle
- pace
- smooth
- shape
- limit

## .what

**to slow an invocation to its rate, so the same work takes more time.** the invocation finishes, unstruck.

half of a pair: `spread` · `strike`, the two answers to an invocation that passes a budget key.

| answer | the invocation | on | why |
|---|---|---|---|
| `spread` | slowed to the rate, and finishes | each `iron.*.rate` | the same work fits, over more time |
| `strike` | cancelled or refused, and marked | every other key | more time cures naught: a wait frees no space, and spends more wall |

- in the ledger it is `slowed.byBudget`: how long an invocation was spread, per rate key. `slowed` is the wider word: a busy box slows an invocation too,
  `slowed.byBox`, and that is no spread, since no budget did it
- an invocation spread until it passes its `time.wall` is struck on `time.wall`, never on the rate
- a rate spreads, always. a choice per rate is a dream
  (`.dream/v2026_12_28.feat.a-rate-may-strike-instead-of-spread.md`)

## .refs

- `term=mech.budget.strike._.choice._.md`
- `term=mech.budget.iron.rate._.choice._.md`
- `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/1.vision.domain.subdomain=budget.key.md`

## .reason

- `term=mech.budget.spread._.choice.reason.md`
