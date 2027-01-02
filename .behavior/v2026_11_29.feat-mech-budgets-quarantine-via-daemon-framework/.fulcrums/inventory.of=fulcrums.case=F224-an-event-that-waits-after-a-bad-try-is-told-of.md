# F224 — an event that waits after a bad try is told of

- **amended by F226**: one rule tells of every event that waits, whatever left it so

- **fork**: an event fails once, and the stream goes quiet. F51 settled that it waits for the next event, "visible as `kept`". but no one looks at a `kept` event that isn't told of, and it may be
  a crew that waits on an answer. what tells them?
  - (a) naught: F51 as it stands
  - (b) a timer, or a wake that waits: F51 ruled both out
  - (c) the stop, as for an event that its peers cut short three times (F206)
- **taken**: (c). an event still `kept` whose last bad try is over 10 minutes old is one line at the stop, per sock and skill, with how many, what the last run wrote, and `rhx init`, which has
  every sock try what it owes. so on a busy stream, where the next try comes in seconds, it is never seen
- **the rung**: reuse, of F206's notice
- **amends**: F51, F206
- **rework**: clean · **revoke**: two-way
- **confidence**: 87%
- **where**: blueprint, contract 16, codepath d; usecase 10
- **verdict**: best-guessed 2026-12-30, from a peer review
