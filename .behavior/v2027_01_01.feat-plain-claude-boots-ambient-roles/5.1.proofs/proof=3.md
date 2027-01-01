# proof 3: the key names an absent agent file

verdict: claude starts, exits 0, and answers. an absent file does not break a session.

ran: real haiku, temp repo, temp home, `settings.local.json` = `{"agent":"ambient"}`, no `.claude/agents/ambient.md`. the test `blackbox/cli/plain-claude.ambient-agent.realbrain.acceptance.test.ts` [case2] asserts status 0 and the reply PONG; it passed.

consequence: an absent file is quiet, not loud. the no-render notice must carry the human to `rhx init`, and the key lands only beside its render (the vision's committed guard).
