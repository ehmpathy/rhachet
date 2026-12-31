# S120 — two core subdomains: budget and triggs

## .said

2026-12-29:

> so, requirement wise, in this behavior it seems like we have two core subdomains. (1) budget (declaration,
> observation, enforcement); (2) triggs (declaration, observation, enforcement); ;;; where budget is our
> ability to quarantine abusers of resources; and triggs is our ability to give builders socks + crons + an
> ability to easily register hooks ;;; (especially for .agent/repo=.this, they dont really have a way to
> register hooks right now). and socks + crons is netnew standard for all.

> is that right?

## .settled

- the behavior delivers two things, each declared, observed, and enforced: **budget**, which quarantines what
  abuses the box, and **triggs**, which give a builder socks, crons, and an easy way to register hooks
- a `.this` role registers its own hooks, which no path allows today
- socks and crons are new for every role

## .landed

| what | where |
|---|---|
| the two halves | the yield, `.what this builds`; `1.vision.domain._.md` |
| triggs for a `.this` role | F100; the yield, point 0; `inventory.of=requirements.case=33` |
