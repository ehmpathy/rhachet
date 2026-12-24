# F2 — the ttl is a constant, no env override

- **the fork** — expose the ttl as an env var (e.g. `RHACHET_CLONE_SAY_DEBUG_TTL_DAYS`) or keep a
  named constant only
- **taken** — a named constant, passed as an input to the prune op so tests vary it
- **why** — no actor has asked to tune it; an env var is a new public contract to parse, validate,
  and document, for a cache dir. the wish says "with a default", which a constant satisfies
- **rework** — clean: the op already takes `ttlDays` as input; an override is one read at the call
  site
- **confidence** — 80%: "a default" could imply the wisher expects an override
- **where** — `writeCloneSayDebugLog` call site
- **verdict** — open
