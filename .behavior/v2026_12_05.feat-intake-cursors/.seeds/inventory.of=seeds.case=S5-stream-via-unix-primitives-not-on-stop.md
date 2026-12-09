# S5 — stream via unix primitives, not on stop; consumers not via hooks

## .said

hmmm. why do we do this onStop? isnt there a more efficient way to stream intakes via unix primitives? also, same for consumers. why would it be via hooks? what can we learn from rhachet beav/feat-mech-budgets-quarantine-via-daemon-framework

## .settled

- the capture does not ride the Stop hook; it streams as the transcript grows, on a unix primitive
- a consumer is not a hook rule; it is a subscriber, in the shape the mech framework calls a sock
- the mech framework's law applies: rhachet adds no daemon, and a role builds no wait of its own

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | the outcome world; the pushback footnote on v1's Stop seam |
| `.fulcrums/…case=F21-…` | the watcher lives in the clone's own process |
