# S187 — what review should have caught

## .said

2026-12-30, once the shapes were mended:

> also, what fundamental lessons (rules, briefs) do we need to learn so that we can catch these defects at reviewtime aftnow ? lets reflect. i imagine most will ship to the mechanic or achitect roles. what are the general ones ? the domain object attribute divergences and accretions concern me the most. overfit next. etc.
>
> yes, lets catch that adapter as a followon if its heavy, or solve now if simple

then:

> probably forbid dobj attribute accretion and forbid dobj attribute divergences are two candidates we should dispatch already. but what else? think deeply plz

then:

> add these two explicitly anyway. but what else should we have learned from ? its fine if they're redundant too, its a signal of frequency in importance

> and what else should we have learned from? the overfit one for example?

## .settled

- three rules are asked for: no attribute accretion, no attribute divergence, no overfit contract. an overlap with an ask that is open is fine, as a sign of how often it returns
- the docker adapter goes in now, as it is simple

## .landed

- `rhachet-roles-ehmpathy#1956`, `#1957`, `#1958`
- F351, F352; blueprint, contracts 9 to 12, 14, 16, 18
