# F73 — a quarantined sock refuses each set

- **amended by F273**: so too where another entry is out of view
- **fork**: `[i012]` and `g003` say a set into a quarantined sock is refused, exit 2. the cell
  `inv.sock.quarantined` said each event is still kept and the sender reads `kept`. (a) keep each
  event, run none until the lift; (b) refuse each set, keep none
- **taken**: (b). a kept event that no run will serve piles up until the event ledger fills
  (`[i018]`), and the sender believes it delivered. a refusal names the quarantine and the del, and
  the sender keeps its message upstream, where its own retry policy owns it
- **amended 2026-12-29 (S141)**: a stream is shared, so what is quarantined is a skill on it. a set is refused where
  every skill its event matches is quarantined; where only some are, the event is kept for the rest and the reply
  names the skipped ones (F90)
- **rework**: clean — cell `inv.sock.quarantined`; `[i012]`, `g003` already say it
- **confidence**: 75% — (a) buffers a burst across a short quarantine; a publisher with no retry
  loses events under (b)
- **where**: `[i012]`, `g003`; `1.vision.experience.case=_.md` cell `inv.sock.quarantined`
- **verdict**: best-guessed 2026-12-10, from the second blind review (item 3)
