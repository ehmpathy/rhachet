# philosophy.a-budget-ratchets-practice

> **a budget is rhachet's ratchet for practice. it does not forbid the wasteful path; it makes the
> wasteful path cost more than the good one, so authors choose the good one on their own.**

## .the claim

a limit on a shared cost turns sprawl into a visible price. once the price is visible, the cheapest way
under the limit is the best practice, and each author who meets the limit moves to it. the move latches:
a limit only tightens by default, so the practice it pulled in never slips back out.

the budget is the nudge. the practice is what the nudge buys: efficiency, reuse, and a shape that
others can compose.

## .the precedent — boot budgets

`boot.yml` limits a role's boot payload (`budget.tokens`). the limit fired on every stop that crossed it,
and each response to it was a best practice, adopted with no rule that demanded it:

| the pressure | the practice it pulled in |
|---|---|
| a subdomain of ~200 term files at ref | a catalog at `say`, its members under `not` (`rule.always.boot-an-oversized-subdomain-as-its-catalog`) |
| a long rule at `say` | a `.md.min` that keeps the cue, the argument moved to ref (`rule.prefer.rules-that-refout`) |
| four skill docblocks at 2,288 tokens | every skill at ref; `--help` renders the manual on demand |
| a new `say` brief | it displaces an old one, or condenses, or moves to ref; it never just piles on |

the boot cost stopped its sprawl, and the corpus got easier to read as it got cheaper to boot.

## .the same move — mech budgets

a role's budgets limit what each mech may spend: cpu, wall, memory, processes, live clones. the limit
pulls toward the same kind of practice:

| the pressure | the practice it pulls in |
|---|---|
| a daemon detached from a skill is killed as an orphan | a cron or a sock, which the os wakes for one budgeted skill invocation at a time |
| two invokers of one daemon start two of it | one keeper: both invokers share its one box and one budget, so its skill finds what is up |
| a slow skill breaches `time.wall` | the work is split, cached, or moved to a cron invocation that fits |
| a skill near its limit on every invocation | the ledger shows the figure; the author tunes from it, with a `reason` |

## .how to design a budget that ratchets

- **no path goes unmeasured.** a limit applies only where someone wrote one, so an upgrade breaks no one. each
  invocation with no limit still writes its cost to the ledger, so sprawl shows, and its author prices it from
  figures. a role's release is where a budget is required
- **the refusal names the better practice as its fix**, first, before any way around it
- **the better practice is cheaper under the limit, not merely allowed.** a framework pass gets a
  budget per pass and a promise of one pass at a time; a keeper's process gets neither, and is named at every boot
- **an escape is legal, declared, priced, and loud.** a keeper needs a `reason`; a key above
  the default needs a measured `reason`; each shows at boot. a hidden escape is a defect; a declared
  one is a cost the author chose
- **a limit tightens by default.** to raise one is a reviewed choice with a measured figure behind it
- **measure to move.** the ledger records what each invocation cost, so a limit is tuned from figures

## .the bound

a budget nudges conformed authors; it does not judge intent or chase deliberate evasion. a limit so
tight that no practice fits it pushes authors to hide work, not to improve it — the cure is a
declared escape and a measured raise, never a looser default.

## .see also

- `.agent/repo=.this/role=any/boot.yml` — the boot budget, and the measures behind its cuts
- `../domain=roles.mech/catalog.of=mech._.md` — the mech budgets this brief serves
- `define.actor-clone-hierarchy` — the other ratchet: lessons latch forward into the actor
