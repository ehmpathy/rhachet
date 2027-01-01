# F5 — a clone settings keys may follow the repo actor, not its own render

**the fork:** make the ambient agent a repo-actor-only concern, so a clone's `agent` key and deny always follow one writer; or keep the per-actor write as built.

**taken:** kept as built. a clone spawns with the system prompt file flag and user-only sources plus `--settings`, so it boots from that flag and never from the `agent` key (proofs 1 and 10, measured with a real haiku). the skew the reviewer names leaves, in the worst case, an agent file with no key, or a key with no file, in a clone's own dir. neither reaches a plain session, which reads only the repo actor's dir.

**rework:** clean — the pure transformers already exist; a repo-actor-only branch in `setBrainDirBoot` plus the same transformer in the clone settings writer is a local change with no caller built on it.

**confidence 60%:** the claim that a clone with the deny and no key leaves the repo agent un-offered is inferred, not probed.

**where:** 5.1.execution, round i003, the l3 lanes.

**verdict:** open.
