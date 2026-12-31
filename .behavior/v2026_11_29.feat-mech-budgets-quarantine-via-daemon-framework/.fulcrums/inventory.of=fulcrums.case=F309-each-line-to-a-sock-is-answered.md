# F309 — each line to a sock is answered

- **amended by F311**: the name in `wanted/` stays till the wake itself takes it away, so there is naught to put back
- **fork**: past 32 connections systemd closes one with no reply (F178). an event's sender notices, and sends again. an ask and a `room` line had no reply to wait for, so a line that was turned away was lost, and no one knew
  - (a) leave it: later events on that sock mostly cover it; the last of a burst has none after it
  - (b) the wake answers `heard`, and all senders share the one retry an event has
- **taken**: (b), `setMechSockLine`
  - an init sends to all socks at once, so it waits `sockReplyWait`, 10 s, once at most. what no one heard is named in one line, and no exit changes, since each event of it is `kept`
  - a `room` line is sent for `sockRoomSend`, 1 s: the call that left the place waits on its gate meanwhile
- **the name in `wanted/` still goes before the line is sent, and is put back where none heard it.** to take it away only after `heard` has a hole: the woken entry may have found the width full again, and left its name anew, by then. that new name would go with the old one, and no one would look again
- **the rung**: reuse, of the retry an event's sender has
- **amends**: F178, F234, F301
- **rework**: clean · **revoke**: two-way
- **confidence**: 92%. the 100 ms a call may wait where a name is there is an estimate
- **where**: blueprint, contracts 12, 13, 18, 19, 20, codepaths c, d, and f; `[i018]`
- **verdict**: best-guessed 2026-12-30, from a peer review
