# F7 — the no-render journey is proved by the zero-roles init and a live plain claude, not by a package-role fixture

**the fork:** add an acceptance test for an upgraded repo that carries a role package, with the key in its settings and no agent file; or prove the no-render cell by two tests that cover its two halves.

**taken:** two halves. (1) the key never lands without its file: `setBrainDirBoot` writes both under one mutex, or neither; `init.no-render.no-ambient-agent` snaps the init of a repo with no roles, and `setBrainDirAmbientAgent` tests the drop. (2) a plain claude in a repo with no render is stock claude: `plain-claude.ambient-agent.realbrain` [case11], and [case2] for a key whose file is absent. the upgraded repo with a key and no file cannot be produced by rhachet, so a fixture for it would test a disk condition a human would have to forge, and [case2] already covers that condition.

**rework:** clean — one more acceptance test and snapshot, on the fixture of a repo with a role package.

**confidence 70%:** the lane read the seed's words as a demand for that exact fixture; the seed asks for the first case a human meets on an upgrade, and both halves answer it.

**where:** 5.3.verification, round i001, lane r4.

**verdict:** stands, as taken (the shepherd).
