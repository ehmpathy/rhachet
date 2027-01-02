# F237 — no event is answered while an entry of its sock can't be read

- **superseded by F266**: its (a) is taken after all, with no new status: the event is `kept`, `why: unseen`, and each peer runs at once
- **amended by F243**: a role whose package was taken out is `gone`, not `unread`, so it stops no peer
- **fork**: two roles read one sock, and one role's `mech.yml` has a typo. F216 closes with no reply only where the wake finds no entry at all. here it finds the sound one, answers `filtered` or `kept` by that one alone, and
  the other role never gets the event, though its sender was told that it is settled
  - (a) keep the event for the entry that can't be read, and judge its filter later: a new status, a `kept` that may still turn out `filtered`, and an event that waits with no run to say why
  - (b) close with no reply, as F216 does. the sender still has the event, tries for 10 s, and exits 1
- **taken**: (b). before any reply, the wake looks at each entry that the unit's `Entries=` names. one whose role is `unread`, or that a fault dropped, and that someone alive carries → no reply
  - a sync that writes a shared unit again keeps, in `Entries=`, each entry of a role it could not read. else the wake would not know to ask
  - an entry that was never installed is in no `Entries=`, so a new one with a typo stops no one
- **what it costs, said plainly**: a typo in one role stops the events of its peer on that sock too, till it is fixed. none is lost, each stop names the typo, and the next stop after the fix is silent
- **the rung**: reuse, of F216's own answer
- **amends**: F216
- **rework**: clean · **revoke**: two-way
- **confidence**: 86%
- **where**: blueprint, contract 13, codepath d; usecase 10; `[i019]`
- **verdict**: best-guessed 2026-12-30, from a peer review
