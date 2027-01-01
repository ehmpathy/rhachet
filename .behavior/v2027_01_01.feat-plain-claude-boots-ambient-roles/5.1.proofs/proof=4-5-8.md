# proofs 4, 5, 8 (cost half)

real haiku, temp repo, temp home; the same test file (21 tests, passed).

## proof 4: a brief changes between two plain sessions
verdict: yes. the agent file is read at each session start. the second session, after the body was rewritten, answered with the new body, with no hand step.
consequence: the stale check is needed only for a render that lags its roles; the file itself needs no reload.

## proof 5: a worktree
verdict: a worktree that has neither file still boots the main checkout's agent (up to 3 turns; the sign shows in at least one, and the brain's answer varies by turn).
consequence: claude finds the main checkout's `.claude/`, not the worktree's. case 4 of the vision needs no link of its own in the worktree, and a worktree boots the main checkout's render, which can lag the worktree's roles. the stale notice must say which render it meets. the earlier guess that a worktree finds its own files is wrong.

## proof 8, the cost half
verdict: the agent file is offered as a subagent to any session: `ambient` shows in the delegation targets of a session with no key (in at least one of three turns). with `permissions.deny: ["Agent(ambient)"]` it does not show in three turns. the deny leaves the main session's agent intact (proof 8, deny half).
consequence: the deny is needed, not a fallback. the cost is the description line only (the body loads when a subagent runs). the build writes `Agent(ambient)` into `permissions.deny` of `settings.of.repo.json`, beside the `agent` key. a mistaken spawn is not measured; the deny removes the offer.
caveat: a brain's answer to a "name your targets" prompt varies turn to turn, so each sign is a presence test over up to three turns.

## still open
- proof 1, the clone half: which `ambient.md` a clone of another actor finds
- proof 9: the no-render case in a repo that is not rhachet
