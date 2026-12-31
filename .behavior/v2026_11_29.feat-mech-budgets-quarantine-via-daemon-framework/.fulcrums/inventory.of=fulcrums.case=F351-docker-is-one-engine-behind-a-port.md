---
rework: clean
revoke: two-way
---

# F351 — docker is one engine, behind a port

- **fork**: how does the core speak of what docker starts for a keeper? (a) by docker's name, in a limit, a notice, and the env's table; (b) of an **engine**, a program that starts a process on a skill's behalf, with docker its one adapter; (c) as (b), with a config to pick among engines
- **taken**: (b). `MechKeeperEngine` asks four questions: can what it starts be put in a box, what stands in for it, what does it still have of some boxes, what does it run outside one. the core goes over `MECH_KEEPER_ENGINES`
- **why**: the fact is general, a process whose parent is not the skill, and docker is the first case of it. with its name in a limit and a notice, a second engine would rename both. (c) is machinery for a case no one has
- **what it costs**: one dir, one shape, one more test. no behavior differs: the same relay, the same words to a person, since an engine gives its own noun
- **amends**: F112, F331, F333, by their names: `dockerWait` is `engineWait`, `container-outside` is `process-outside`
- **confidence**: 94%: the port agreed; its name and its four questions best-guessed
- **where**: blueprint, contracts 11, 14, 16, 18; the file tree, `keepers/engines/`; codepath e; `define.keeper.md`
- **verdict**: ruled 2026-12-30
