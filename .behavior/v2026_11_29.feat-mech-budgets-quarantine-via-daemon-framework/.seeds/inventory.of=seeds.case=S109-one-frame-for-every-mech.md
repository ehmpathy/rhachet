# S109 — one frame for every mech: what fires it, a filter, an invoke, a budget

## .said

2026-12-28, on `rhx roles keeps start`:

> why do we need keeps start vs `rhx $skill` ? can you explain

> why wouldnt we know that the skill can spawn a keep via its registration in the mech.yml ?

> why isnt the fact that dev.server is a keep enough? why even specify skill again ?

on a budget per trigger:

> one skill may be invoked with different params by a hook than non

> so each trigger needs its own budget configurable too

on the shape of an entry:

> and what if we have different socks which invoke the same skill with different entries ? and yeah,
> why dont we just match the { filter, budget, invoke } pattern ? command -> invoke

> yes. and then socks can have filters too.

on the name of an entry:

> and why not add slugs on the hooks too then? optional for socks too ? and what is slug, is slug the
> "from" ? or what. how would socks work without a source ?

> no 'from.' from -> source

> should we just call the cron duration a source too ?

> why -> reason

> how would this work? `filter: { what: 'review' }` ; why wouldnt it be a regex ?

> so it seems like here we're defining both the router and the budget system for mechs, right?
> router -> filter + invoke + source

## .settled

- a mech framework is two systems: the **router** (`source`, `filter`, `invoke`) picks what runs and
  when; the **budget** caps what each run may use, and answers a run past it
- every trigger and keep is one entry of one frame: what fires it, an optional `filter`, an `invoke`,
  an optional `budget`, an optional `slug`. it is the shape a role's hooks have today, with `command`
  renamed `invoke` and `timeout` moved into `budget`
- `invoke` is a skill and its params, in one string. there is no `skill` field and no `args` field
- each entry may set its own budget, and has its own strikes and its own quarantine
- a sock names its `source`: the socket its events arrive at. it may `filter` them, as a hook does
- `filter.what` is a regex, matched whole: over a tool's name for a hook, over an event's `kind` for a
  sock
- every field that says why is named `reason`, never `why`
- `slug` is the entry's name alone, optional on every kind
- a keep starts by `<its invoke>`. `rhx roles keeps start`, the keep's `what`, and `allow.keep` go

## .landed

| what | where |
|---|---|
| the frame | F89; the yield, point 0 and the sample `mech.yml`; `[i006]`, `g001`, `g006`, `g007`; the five catalogs |
| a source and its filter | F90; `[i017]`, `[i019]`; the sock catalog; `howto.feed-a-sock` |
| a keep starts by its invoke | F87; `[i005]`, `[i010]`; `case=7`, `case=14`, `case=15`; the keep catalog |
