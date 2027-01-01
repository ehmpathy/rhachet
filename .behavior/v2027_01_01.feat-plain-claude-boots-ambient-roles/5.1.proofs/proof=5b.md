# proof 5b — the usual worktree: its own render wins

**question:** main has marker A, the worktree has its own render with marker B. which does a plain claude in the worktree boot?

**measured:** B. the worktree boots its own agent, and marker A never shows. a real haiku, a temp repo, a temp home, up to 3 turns for the sign. the test is `[case7b]` in `blackbox/cli/plain-claude.ambient-agent.realbrain.acceptance.test.ts`, and it passed with the whole file (27 of 27).

**so:**
- a worktree that has had `rhx init` reads its own briefs, so case 4 is met.
- proof 5 stays true for the narrow case: a worktree with no render of its own boots the main checkout's.
