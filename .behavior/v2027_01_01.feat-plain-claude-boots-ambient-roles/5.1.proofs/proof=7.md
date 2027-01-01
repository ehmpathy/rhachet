# proof 7: a subdir of the checkout

verdict: yes. from `sub/deep`, claude finds both the key (`.claude/settings.local.json`) and the agent (`.claude/agents/ambient.md`, by a walk up from the cwd), and answers with the agent body (the marker).

ran: real haiku, temp repo, temp home; [case1] [t1] of `blackbox/cli/plain-claude.ambient-agent.realbrain.acceptance.test.ts`; it passed. [t0], at the root, passed too: a plain claude boots the agent body as its prompt, with no enroll.

consequence: a subdir acts as the root. no gap to name.
