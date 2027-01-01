# F5 — a clone settings keys may follow the repo actor, not its own render

**the fork:** make the ambient agent a repo-actor-only concern, so a clone's `agent` key and deny always follow one writer; or keep the per-actor write as built.

**taken:** repo-actor-only. `setBrainDirBoot` writes the agent file and keys only into the repo actor's brain dir (or a brain dir outside the actor layout). the clone settings writer strips the `agent` key and the `Agent(ambient)` deny from every actor but the repo actor. a clone boots from its system prompt flag, so it needs neither; the two writers can no longer skew in a clone's dir.

**rework:** clean — one gate in `setBrainDirBoot`, one transformer call in the clone settings writer, two tests. no caller built on the prior shape.

**confidence 80%:** the gate compares the actor dir to the repo actor dir; a live-brain probe of a clone of a repo with roles is owed on the named live flag.

**where:** 5.1.execution, round i003, the l3 lanes.

**probe:** `rhx test.acceptance.brainlive --scope 'path://plain-claude.ambient-agent'` ran 27 passed on a real brain. case10 boots a clone by its flag beside an `agent` key, and the flag wins; a clone with no key meets no rival, so it boots by the flag alone.

**verdict:** stands, as built above.
