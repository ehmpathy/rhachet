# S7 — cursors over the whole clone exchange, with filters and threshold notice

## .said

we do want to make cursor trackage against transcripts simple though for consumers. e.g., manage the [position] per consumer via a centralized cursor storage. does that fit in with the rhachet scope? or did we overfit to consumers? cause ideally, we'd support the ability for folks to easily get and set intakes based on their cursors. (or maybe, more generically, clone exchange — not just the intakes, but the full input and output with efficient filters. and then have the ability to register a socket to be notified whenever their filter crosses a time | size threshold. know what i mean?

## .settled

- rhachet owns each consumer's cursor position, in one central storage per clone
- a cursor reads the whole clone exchange, input and output, through a filter; the human intake is one filter
- a consumer can get and set what its cursor has absorbed
- a consumer registers a socket, and is told when its filter's backlog crosses a time or a size threshold

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | the cursor contract; the threshold notice |
| `1.vision.inventory.of=*` | the constraints of the cursor |
