# g002 — a breach is cancelled and struck

## .promise

the verdict on a run, as a role author observes it: a run past a key of its own budget is cancelled
while it runs (`[i001]`); it takes one strike, and a shared cap never strikes, and a run past an
`iron.*.rate` is spread, never cancelled or struck (`[i002]`); the third strike within the strike window (one hour, or
three ticks of the cron where longer) quarantines the skill on that trigg (`[i003]`). the count and the window keep
their sense outside a major, and no key sets them. a run that no budget reaches is measured and never struck
(`[i008]`).

## .exclusions

- how soon after the breach the cancel lands, beyond "while it runs"
- which run the kernel ends first inside a sum past `iron.ram.size`
- the strike record's fields beyond `skill`, `trigg`, `key`, `value`, `at`

## .proof

the six nheuron skills (`case=10`), each cancelled at its own key; three strikes quarantine the skill on its trigg
