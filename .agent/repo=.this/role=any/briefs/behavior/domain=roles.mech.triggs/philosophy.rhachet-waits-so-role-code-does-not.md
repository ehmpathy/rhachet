# philosophy.rhachet-waits-so-role-code-does-not

> **most daemons exist only to wait: on a clock, or on an event. the os does the wait, and rhachet
> wires it. role code runs only when there is work, as one measured skill invocation, and is gone at its
> exit. between invocations, no process of a role lives, save a keeper's kept process; and no rhachet process lives just to wait
> for a trigg.**

## .the move

a role author never builds a timer, a local listener, a retry loop, or a dedupe. each is paved once,
measured once, and tuned once for every role:

| the role wants | the author declares, in the role's build | the os and rhachet do |
|---|---|---|
| work on a clock | a cron: `source: 'rhx get cron://PT1H --output echo'` + `invoke` | an os timer wakes one short `rhx` process per tick; a late tick is skipped, never stacked |
| work on events a local process sets | a sock: `source` + `filter` (or `null`, for every event) + `invoke` | an os socket accepts each event, for the tree or for a clone; rhachet checks it, records it in the ledger, runs each matched trigg's skill once per event, the event on stdin |
| work on a brain event | a hook: the event + `filter` (or `null`) + `invoke` | the brain-cli fires it through `brain.hooks.dispatch` |
| a process that stays warm | a keeper: a skill with `keeper: { reason }`, why it must stay up | rhachet makes its box, limited before the invocation; each process the invocation leaves lives inside it |

the author writes the skill. the skill decides what a tick or an event means.

## .the upstream is downstream's

rhachet never dials an upstream. a feed from github, slack, or a queue reaches a sock through a
publisher the role declares: a cron that drains a queue, or a keeper that keeps a live feed open. the
publisher checks the upstream's authenticity and sets each event into the sock
(`../domain=roles.mech.triggs.socks/howto.feed-a-sock._.md`).

## .why

| hand-built | the headache | paved |
|---|---|---|
| a `while sleep` loop | cores eaten while idle; no budget; outlives its clone | a cron: no process lives between ticks |
| ticks behind a slow invocation | overlap; a box that drowns at load | one invocation at a time, by the os itself; a late tick skipped and recorded |
| a local listener | a leaked process; events lost when it dies | a sock: bound by the os; each event kept in the ledger before `kept` |
| a retry loop | retry storms; one bad payload poisons the loop | 3 tries, then that one event reads `failed`, and someone is told |
| a dedupe per role | done wrong, differently, in each role | the ledger dedupes on `exid`, once, for every sock |
| no measurement | no one knows what costs what | every invocation in the ledger; where a budget reaches it, watched live and cut at its breach |
| a supervisor | one more process to crash, restart, and measure | none: the os wakes each invocation, every fact lives on disk |

N hand-built daemons become zero, and rhachet adds none.

## .the ratchet

a hand-built daemon is an orphan: ended at its launcher's exit, and struck, where a budget reaches the invocation. a paved mech
runs cheap and untouched. a budget pushes each author onto the paved path
(`../domain=roles.mech.budget/philosophy.a-budget-ratchets-practice.md`).

## .the exception: a keeper

a keeper is for a process that must stay warm between invocations (a dev server, a browser session, a test
database), or a publisher that keeps an upstream feed open into a sock. it is a skill with `keeper: { reason }`, why it
must stay up. rhachet makes its box, limited before the invocation, and each process the invocation leaves lives inside it, under the
keeper's one budget. a keeper never waits on a clock (a cron) or on local events (a sock)
(`../domain=roles.mech.skills.keepers/define.keeper.md`).

## .see also

- `../domain=roles.mech.triggs.crons/catalog.of=mech.kind=cron.md` · `../domain=roles.mech.triggs.socks/catalog.of=mech.kind=sock.md` — the two paved waits
- `../../domain.terms/term=mech.trigg.cron._.choice.reason.md` · `term=mech.trigg.sock._.choice.reason.md` — every
  alternative argued and rejected
- `rule.forbid.mech.daemons.md` — the cue for an author
- `../domain=roles.mech/catalog.of=mech._.md` — the four kinds and how they interact
- `howto.debounce-a-skill.md` — a hook and a cron invoke one skill under a lock
