# domain.term: brain.exchange.cursor.dormant

term.chosen   = dormant
term.kind     = adj                  # a cursor status, with a cause
term.boundary = brain.exchange.cursor
term.synonyms.forbidden:
- paused
- suspended
- idle               # `idle` is a clone's word: no transcript growth
- blocked            # `term=blocked` is taken
- stalled

## .what

**a cursor that reads naught, sets naught, and arms no timer, until a wake.** two causes:
- `dormant · quarantined`: its sock's copy refused a set (`[i005]`)
- `dormant · faulted`: a fault in the clone process (an unparseable line, a watch refused, a set
  that threw, an unreadable position, a truncated file); the cause is named (`[i011]`)

wakes: the next transcript growth, a spawn, or an operator `set` (F22), each with one try. never a
poll.

the status set is closed: `live` · `dormant · quarantined` · `dormant · faulted`.

## .refs

- `.behavior/v2026_12_05.feat-intake-cursors/1.vision.experience.case=3.a-consumer-down-catches-up-from-its-own-position.md`
- `.behavior/v2026_12_05.feat-intake-cursors/.fulcrums/inventory.of=fulcrums.case=F22-a-dormant-cursor-wakes-on-growth-not-on-a-poll.md`

## .reason

- `term=brain.exchange.cursor.dormant._.choice.reason.md`
