# F1 — who redeems the device code: the re-run alone, or the extant keyrack daemon

## .the fork

- **(a) the re-run alone.** the first run issues the code and exits; no process waits. the re-run
  calls `CreateToken` once. an approval redeemed after the code's life (~10 min) is lost, so the human
  approves again, and the first run's output must say by when to re-run
- **(b) the extant keyrack daemon redeems it.** the first run hands the code to the daemon keyrack
  already runs for renews; the daemon asks aws once per `interval` until approval or the code's death,
  and writes the token. no new process is spawned, and an approval made at any moment inside the
  code's life is kept, whenever the re-run comes

## .taken

(a), the re-run alone.

- it is the issue's direction, and its done-when reads "once `keyrack unlock` exits, no process of it
  is left". a daemon kept alive only for an unredeemed login, on a box with no keys yet, is a process
  of it
- the daemon outlives a device code by design (15 min idle window, 15 min startup grace:
  `scheduleAutoTermination.ts`), so (b) is reachable, but it keeps a keyrack process alive to wait,
  which is the cost the wish names

## .rework

clean. both paths share the in-flight record, the oidc calls, and the token write; they differ only
in which process calls `CreateToken`. a switch to (b) adds one daemon command and a tick, and moves no
contract.

## .confidence

70%. the issue also says the builder "may find a better way", and (b) keeps the one behavior (a)
loses. the trade is the shepherd's to rule: fewer processes, or no lost approval.

## .where

`1.vision.yield.md` § evaluation and § open questions.

## .verdict

ruled (a), the re-run alone, by the shepherd, 2027-01-01. a daemon that lives for one login is iron
spent, the cost the wish names. the lost approval (b) would have kept is closed another way: the
output names the last good minute, a margin before the code dies, so a caller who re-runs as told
never loses an approval made in time (seed S2).
