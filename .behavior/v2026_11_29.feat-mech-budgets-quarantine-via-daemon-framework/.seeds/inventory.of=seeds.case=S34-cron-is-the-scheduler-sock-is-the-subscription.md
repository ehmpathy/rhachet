# S34 — a cron is the scheduler, a sock is the subscription

## .said

ok, git.pull.watch is a cron, that polls right. and a subscription is a sock that listens to github events via websocket or webhook.

cron = rhachet's scheduler, sock = rhachet's subscription, exactly

## .settled

- a cron is rhachet's own scheduler: the supervisor owns the timer, and each tick starts one run
  under the cron's budget. (the word `scheduler` alone, as in `allow.scheduler`, still names an os
  tool, which a run may not call; for a cron, say rhachet's clock)
- a sock is rhachet's subscription: it declares the source it subscribes to, `from:` exactly one
  generic transport. `socket: <name>` is local, and peers, skills, and hooks send to it;
  `webhook: { path: /github }` is a path rhachet listens on, and the service posts to it;
  `websocket: { url: wss://… }` is a connection rhachet dials out and keeps. the supervisor keeps
  the subscription while a skill of the role has the sock set; each event that arrives starts one
  run, with the event on stdin, under the sock's budget (F37)
- there is no relay keep. a keep is only a role's own long-lived process, such as a warm client; it
  never keeps an outside subscription and never forwards into a sock
- `git.pull.watch` is a cron that polls; it has no sock twin. a github-events subscription is a
  separate sock, e.g. `sock.github.events` with `from: { webhook: { path: /github } }`, whose run
  handles one event (a review landed on pr 42)
- unchanged: a cron and a sock are two mechs, each set, budgeted, struck, and quarantined under its
  own key (`i006`); any run may findsert a keep its mech names in `allow.keep`; rhachet starts naught;
  a sock serves one event at a time, oldest first, and retries a cancelled event to 3 tries, then
  quarantines that event apart (F30)
- a sock not set keeps no subscription: a `socket` send is refused (exit 2, the set command named),
  a `webhook` post gets a refusal (e.g. 503) and is not queued, a `websocket` is not dialed
  (`i012`, F35)

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | the daemon framework bullets: the supervisor owns the clock and the subscriptions |
| `.archive/archive._.md` (the retired `i026`) | the supervisor owns the clock and the subscriptions |
| `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.triggs/inventory.of=invariant.case=i012-a-trigg-and-a-sock-copy-exist-exactly-while-their-role-is-carried.md` | a sock not set keeps no subscription, by source |
| `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.budget.layer/inventory.of=invariant.case=i005-live-invocations-fit-every-cap-above-them.md` | event terms, the event quarantine |
| `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.triggs.crons/inventory.of=guarantee.case=g006-a-cron-runs-its-skill-once-per-tick-one-invocation-at-a-time.md` | one run per event from the source |
| `1.vision.experience.case=14.one-watch-three-ways.md` | [t2]: the cron and a webhook sock |
| `1.vision.experience.case=15.two-mechs-one-keep.md` | the cron `git.pull.watch`, the sock `github.events`, one keep; no relay |
| `1.vision.experience.case=_.md` | `frame.keep.forwards` retired as impossible; `frame.sock.subscribed` |
| `1.vision.experience.case=6.*`, `case=7.*` | event terms; a role may not keep its own listener or subscription |
| `1.vision.domain._.md` | the daemon line: the clock of a cron, the subscription of a sock |
| `.fulcrums/` | F37; F35 reworded |
| `briefs/mech/catalog.of=mech._.md`, `catalog.of=mech.kind=sock.md`, `=keep.md`, `=cron.md` | the decomposition, the interactions, the `from:` source, no relay |
| `briefs/mech/inventory.of=brief.subdomain=daemon.case=define-daemon-framework.md`, `…=mech.case=domain-terms.md` | the subscription; `inbox` is not a term |
