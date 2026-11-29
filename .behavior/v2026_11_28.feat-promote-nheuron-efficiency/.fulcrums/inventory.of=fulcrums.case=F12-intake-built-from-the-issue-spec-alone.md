# F12 — the human intake is built from the #857 spec alone

## .the fork
- (a) wait for nheuron to push the intake source (`.route/v2026_11_27.achievement.lift-the-human-intake/`,
  `intake.sh`, its suite)
- (b) build line 9 from the #857 body: `.agent/.actors/<actor>/.intake/<UTC day>.jsonl` with `{id, at, text,
  transcript, byte}`, one offset read of the transcript at Stop under a lock, verbs `capture` / `read --consumer` /
  `ack --consumer --through` / `get`, one cursor per consumer, 30-day floor

## .taken
(b), and a radio ask to nheuron for the source so the suite can be checked against it. the source is on no ref
of uladkasach/nheuron the research reached. the issue fixes the contract and the costs; the drop list of
mechanized sends is the part most at risk.

## .sub-calls taken (best guesses, from the issue's leans)
- the drop list is the harness's own injections plus what each role declares in `role=*/intake.yml`
  (`drop:` / `doubt:` prefix lists). a role extends the list; it never edits a shared one
- a turn with no sender mark is kept: a doubt prefix or a pasted treestruct tags it `origin doubtful`, never
  drops it. a false drop loses the human's words; a false keep costs a consumer one read
- per clone, not per worktree: the dir is `<actor>/.intake` from `CLAUDE_CONFIG_DIR`, else the repo actor's
- no role wires the capture by default. a role that reads the intake declares `rhachet intake capture` on its
  own onStop (`roles/howto.wire-the-intake`); a second capture of one Stop reads naught
- no capture prunes. the 30-day floor stays true because no path deletes a day file; a prune verb is left to a
  later need
- the capture is a node cli verb, not the issue's bash executable: an idle Stop costs 145–180 ms wall through
  the bin, against the issue's 14–18 ms. one code path and the mechanic rules, at ~10x the wall cost

## .rework
clean: the contract is the issue's; only the filter and the hook form may move.

## .confidence
45% that the filter matches nheuron's without its source. 60% that ~150 ms per Stop is acceptable for the roles
that wire it.

## .verdict
open
