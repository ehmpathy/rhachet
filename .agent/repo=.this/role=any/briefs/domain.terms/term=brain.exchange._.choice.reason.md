# domain.term.reason: brain.exchange

## .etymology

`exchange` is already the third grain of the brain ladder this repo declared (series → episode →
exchange). the cursor work needed a word for every unit in the transcript a consumer may want, and
the ladder already had it. so the term was reused, not coined.

the boundary is owed because `socket.exchange` claimed the bare word first, for a request-reply
round on a clone socket. "exchange, of what?" has two answers, brain or socket, so each carries
its boundary (`rule.require.boundary-qualified-terms`).

rejected:
- `intake`: the v1 name. it named one kind as if it were the whole, so it could not cover brain
  replies or tool calls once the wisher widened the cursor to the full input and output (seeds S7,
  S8 of `v2026_12_05.feat-intake-cursors`)
- `turn`: a typed turn is one kind of exchange, not the genus
- `line`: a transcript wire unit; a partial line is not yet an exchange, and one exchange may span
  lines
- `message`: the brain sdk's word for a role-tagged payload; collides with mailbox senses

## .evidence

- **enumeration** (`rule.require.enumerate-before-you-name`): the kinds it must cover are typed
  turn, said text, brain reply, tool call and result. `turn` covers one; `intake` covers one;
  `exchange` covers all and excludes the transcript's non-exchange lines (meta, summaries), which
  enter as `unknown` or as injected lines the `human` kind refuses
- **decomposition**: `1.vision.experience.dimensions.md`, axis `kind`
- **precedent**: the domain.thought brief, which named the grain before this feature

## .disputes

none open.
