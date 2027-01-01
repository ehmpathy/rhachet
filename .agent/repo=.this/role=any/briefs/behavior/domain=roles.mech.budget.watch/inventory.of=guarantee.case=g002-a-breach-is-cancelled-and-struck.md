# g002 — a breach is cancelled and struck

## .promise

the verdict on an invocation, as a role author observes it:

- an invocation past a key of its own budget is cancelled while it runs (`[i007]`), and takes one strike (`[i008]`)
- a call that was cancelled at a limit exits 201: it began. one that was refused exits 2, and naught of it ran (`[g003]`). a skill may exit
  either by itself, so where that matters, its record in the ledger says which (`[g005]`)
- an invocation past an `iron.*.rate` is slowed, never cancelled or struck; a shared limit never strikes
- the third strike in the window quarantines the skill on that trigg (`[i009]`): one hour, or three ticks of the cron where
  longer. no key sets either, and both keep their sense outside a major
- an invocation no limit reaches is measured, and never struck (`[i003]`)

## .exclusions

- how soon after the breach the cancel lands, beyond "while it runs"
- which invocation ends first inside a sum past `iron.ram.size`, and that it is one alone (`[i005]`)
- the strike record's fields beyond `skill`, `trigg`, `key`, `value`, `occurredAt`

## .proof

the six nheuron skills (`case=10`), each cancelled at its own key, exit 201; three strikes quarantine the skill on its trigg
