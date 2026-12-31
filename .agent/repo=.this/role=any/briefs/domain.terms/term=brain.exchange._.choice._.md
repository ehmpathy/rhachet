# domain.term: brain.exchange

term.chosen   = exchange
term.kind     = noun
term.boundary = brain
term.synonyms.forbidden:
- turn                # one exchange may be a turn, a said text, a brain reply, or a tool call
- message
- entry
- line                # a line is the transcript's wire unit; one exchange may span several
- intake              # the v1 word; it named one kind (human) as if it were the whole

term.siblings:
- socket.exchange     # ⚠️ same word, other boundary: one request-and-reply round on a clone socket

## .what

**one unit of what passes between a brain and the world, inside an episode.** the grain below
episode in the brain's ladder: series → episode → exchange (`define.term.brain.episodes`). each
exchange has one `kind`: `human` · `said` · `brain` · `tool` · `unknown`.

claude's word for the record of them is `transcript`; rhachet reads exchanges out of it and copies
none (`[i008]` of `v2026_12_05.feat-intake-cursors`).

## .refs

- `.agent/repo=.this/role=architect/briefs/domain.thought/define.term.brain.episodes.md` — the ladder
- `.behavior/v2026_12_05.feat-intake-cursors/1.vision.yield.md` — where cursors read it
- code: none yet; the dobj lands at the build stone of that route

## .reason

- `term=brain.exchange._.choice.reason.md`
