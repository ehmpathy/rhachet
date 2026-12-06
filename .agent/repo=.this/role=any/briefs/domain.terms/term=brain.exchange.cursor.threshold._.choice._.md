# domain.term: brain.exchange.cursor.threshold

term.chosen   = threshold
term.kind     = noun                 # a field of the cursor: `{ size, time }`
term.boundary = brain.exchange.cursor
term.synonyms.forbidden:
- window
- batch               # a batch is what a threshold cuts, not the rule that cuts it
- debounce
- flush
- limit

## .what

**the rule that decides when a cursor's matched exchanges become one event.** `size` is a count of
exchanges (default `1`); `time` is an iso duration (default none). whichever crosses first cuts the
batch; one event per cross (F27). the event is the notice: no second channel.

setups and what each allows: no threshold (each match sent at once) · size only · time only (one
timer while a batch waits) · size and time.

## .refs

- `.behavior/v2026_12_05.feat-intake-cursors/1.vision.experience.case=5.a-time-threshold-flushes-a-small-backlog.md`
- `.behavior/v2026_12_05.feat-intake-cursors/1.vision.inventory.of=guarantee.subdomain=exchange.cursor.case=g001-the-cursor-declaration-is-stable.md`

## .reason

- `term=brain.exchange.cursor.threshold._.choice.reason.md`
