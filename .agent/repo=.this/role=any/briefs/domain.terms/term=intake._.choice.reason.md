# domain.term.reason: intake

## .etymology

`intake` is the word #857 uses for this concept, and the word its consumers already say: what came in from the
human, once, before any role acts on it. it names the record, not a reader of it. `inbox` was rejected: the
inbox is one consumer of the intake, beside the journalist and the correction detector, and to name the shared
record after one of its readers would hide the others. `transcript` was rejected: the transcript is the brain
cli's whole log (tool calls, replies, hook injections); the intake is the human's turns cut out of it.

## .disputes

none.

## .evidence

timeline (`1.vision.experience.case=10.the-human-words-are-read-once.md`): a human types a turn; at Stop the
intake gains one entry; a crew send or a hook injection with its own mark is dropped; the journalist reads and
acks, and the inbox's cursor does not move; a turn with no provable mark is kept, `origin doubtful`.

attributes: `id` (sorts by instant, then `transcript:byte`), `at`, `text`, `transcript`, `byte`, `origin`
(`doubtful` only). refs: one intake per clone (its actor dir), one cursor per consumer.

invariants:
- a turn kept once is never appended twice (the id dedupe, per day file)
- no human turn is dropped without a sender mark; a doubt keeps it
- a consumer's ack moves only its own cursor, and never backward
