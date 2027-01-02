# S119 — a `filter` is required, and may be `null`

## .said

2026-12-29:

> also, we should make the filter required but nullable. that way, folks always remember to either explicitly
> opt out or set it. they should be encouraged to set it to minimize unnecessary invocations.

## .settled

- `filter` is a required key that may be `null`: an author sets one, or opts out explicitly
- the nudge is toward a filter, since each event it turns away is a run that never starts

## .landed

| what | where |
|---|---|
| the key | F98; `g001`, `g007`; the hook and sock catalogs; every hook and sock sample |
