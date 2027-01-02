# F316 — an event no one has judged has a word of its own

- **superseded by F318**: an event is judged at each pick, so whether it was judged before is asked by no one. the tries it keeps are as here
- **fork**: `why: unseen` said two things. an entry was out of view as the event came, so no one knows whether it fits (F266). or it fits, and its entry went out of view later (F293, F313). once the entry is back both were judged anew, with tries at 0, so an event with two bad tries had three more
  - (a) a field beside `why`: judged, or not
  - (b) a word each: `unjudged`, and `unseen`
- **taken**: (b). `setSockEventSeen` looks at `unjudged` alone. one that is `unseen` has its tries, and goes on from there once its entry is back
- **why not (a)**: a field that says yes or no beside a word that says why could disagree with it
- **what it costs**: one more word, which `get sock://…` prints
- **the rung**: constrain
- **amends**: F266, F293, F313
- **rework**: clean · **revoke**: two-way
- **confidence**: 96%
- **where**: blueprint, contracts 12, 16, 19, codepath d
- **verdict**: best-guessed 2026-12-30, from a peer review
