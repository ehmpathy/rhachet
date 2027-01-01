# proofs 1 (flag half), 2, 6, 8 (deny half)

all ran as real haiku, in a temp repo and temp home, in `blackbox/cli/plain-claude.ambient-agent.realbrain.acceptance.test.ts` (13 tests, passed).

## proof 6, and the flag half of proof 1
verdict: `claude --agent other` beats `"agent": "ambient"` in `settings.local.json`. the reply carried the other agent's marker and not the ambient one.
consequence: the flag is the off switch for one session, and a clone spawn can pass `--agent` to pick its own target.

## proof 2: the tools of the main session
verdict: the agent session and a plain session list the same tools (an identical sorted list from the brain). the agent way loses none, so the output style is not needed and no lost tool is named.

## proof 8, the deny half
verdict: with `permissions.deny: ["Agent(ambient)"]` in the settings, the main session still boots the ambient agent body. the deny leaves the `agent` key intact.

## still open
- proof 1, the clone half: which `ambient.md` a clone of another actor finds
- proof 8, the cost half: whether the description is in the tool list, and whether a session spawns the agent by mistake
- proofs 4, 5, 9
