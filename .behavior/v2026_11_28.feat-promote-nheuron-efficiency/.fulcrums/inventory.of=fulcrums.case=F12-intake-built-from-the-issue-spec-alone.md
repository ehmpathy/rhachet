# F12 — the human intake is built from the #857 spec alone

## .the fork
- (a) wait for nheuron to push the intake source (`.route/v2026_11_27.achievement.lift-the-human-intake/`,
  `intake.sh`, its suite)
- (b) build line 9 from the #857 body: `.agent/.actors/<actor>/.intake/<UTC day>.jsonl` with `{id, at, text,
  transcript, byte}`, one offset read of the transcript at Stop under a lock, verbs `capture` / `read --consumer` /
  `ack --consumer --through` / `get`, one cursor per consumer, 30-day floor

## .taken
(b), and a radio ask to nheuron for the source so the suite can be checked against it. the source is on no ref
of uladkasach/nheuron the research reached. the issue fixes the contract and the costs (idle stop 14-18 ms wall,
one human turn 61-64 ms); the drop list of mechanized sends is the part most at risk.

## .open sub-calls (best guesses, from the issue's leans)
- a role can extend the drop list: yes
- per clone, not per worktree: yes

## .rework
clean: the contract is the issue's; only the filter may move.

## .confidence
45% that the filter matches nheuron's without its source.

## .verdict
open
