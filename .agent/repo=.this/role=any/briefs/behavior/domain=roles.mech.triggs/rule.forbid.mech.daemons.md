# rule.forbid.mech.daemons

> **a role never builds its own wait, and rhachet runs no daemon either. work on a clock is a cron;
> work on an event set into a socket is a sock; the os wakes both. a process that lives past its invocation
> is legal only as a keeper's kept process.**

## .the test

> **what does this process do between bursts of work?**

- it waits for a time → a cron (a schedule)
- it waits for an event a local process can set → a sock (a subscription)
- it stays warm for the invocations that use it (a dev server, a browser session, a test database) → a
  keeper, with a `keeper.reason` that says why
- it keeps an upstream's live feed open (a websocket, `gh webhook forward`) and sets each event into
  a sock → a keeper, as a publisher (`../domain=roles.mech.triggs.socks/howto.feed-a-sock._.md`)
- it does naught between bursts → it should not live past its invocation

| when… | then… |
|---|---|
| you write `while true; do …; sleep N; done` in a skill | 🔴 the strongest cue. a cron |
| you `nohup … &`, `setsid`, or `disown` a process | name what it waits on: a cron, a sock, or a keeper |
| you bind a socket or a port in a skill, for local senders | a sock; rhachet binds it, the skill only handles each event |
| you write a retry loop or a dedupe for events that arrive | rhachet does it before a sock's skill runs: the checks, the ledger, the retries |
| you reach for `crontab`, a systemd timer, `systemd-run`, or `at` in an invocation | refused at the call; only `rhx init` writes os units, for a declared cron or sock |
| a `keeper.reason` says "it polls on a clock" | not a keeper; a cron |
| a `keeper.reason` says "it listens for local events" | not a keeper; a sock |
| a `keeper.reason` says "it keeps the upstream's feed open, into the sock" | a keeper; that is a publisher |
| a skill of the role reads a key from keyrack | no declaration is owed: the keyrack daemon is rhachet's own |

## .enforcement

- a process left in an invocation's node at its exit, in a skill that is no keeper = ended as an orphan, and struck where a budget
  reaches the invocation (runtime)
- an os scheduler call inside an invocation = refused at the call, and the refusal names a cron as the fix (runtime)
- a keeper whose `keeper.reason` names a wait on a clock or on local events = **blocker** in review
- a hand-built timer, local listener, retry loop, or dedupe in a role = **blocker** in review
- a rhachet process that lives just to wait for a trigg = **blocker** in review: the os waits, and no process of rhachet lives for it

## .see also

- `philosophy.rhachet-waits-so-role-code-does-not.md` — why
- `../domain=roles.mech.triggs.crons/catalog.of=mech.kind=cron.md` · `../domain=roles.mech.triggs.socks/catalog.of=mech.kind=sock.md` — the paved waits
- `../domain=roles.mech.skills.keepers/define.keeper.md` — the one skill that leaves a process alive
