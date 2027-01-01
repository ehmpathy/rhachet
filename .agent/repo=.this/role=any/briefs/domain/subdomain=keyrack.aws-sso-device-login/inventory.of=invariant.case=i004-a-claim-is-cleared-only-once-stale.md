# i004 — a claim is cleared only once stale

## .statement

a run's claim on the login slot of an sso session — to start a code, or to ask for its token — is cleared by a peer only once it is older than the longest time a live run could need it.
a peer clears only the claim it judged stale, never one taken since.

## .cases

| case | what is true |
|---|---|
| baseline | a live run's claim stands; a peer waits it out |
| boundary | a run killed mid-claim: a peer clears its claim once past the bound, and the slot comes free |
| boundary | the owner let go and a fresh run claimed anew after the judgement: the fresh claim stands |
| boundary | a start claim and a redeem claim alike: each removal names the claim it judged, so a fresh one that reuses the name stands |
| boundary | an owner whose claim a peer reaped while its ask was out: its release and its hand-back leave the fresh claim untouched |
| boundary | a peer's claim stands while a run waits: the run says it waits, and the most seconds the wait can last |
| boundary | a claim whose age cannot be read: it is read afresh, never trusted as live forever |
| boundary | a live peer keeps the slot past the wait bound: the run refuses and names the files to clear, with no ask of aws |
| boundary | two peers reap one stale claim within the two calls of the check and the move: the file not judged is linked back; at worst the slot is empty for an instant, one extra code is minted, and the human sees a second code, never a lost approval |

## .why

a claim cleared too soon lets a second run mint a code or ask aws inside the interval (`i001`, `i002`); a claim never cleared locks the session out of every login until a human removes it by hand.

## .governs

- the login slot of an sso session

## .backs

- `i001-one-code-per-session-per-box`
- `i002-one-ask-per-interval`
- `i003-no-secret-outlives-its-login` — a killed run's secret goes once its claim is stale
