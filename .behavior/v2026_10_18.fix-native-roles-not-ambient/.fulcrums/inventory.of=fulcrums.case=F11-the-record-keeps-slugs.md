# F11: the record keeps slugs, not `repo/role` refs

- **the case** — a bare init relinks package roles from the record. a slug alone does not say which
  package owns it
- **the fork** — (a) slugs, as every actor record holds today; the relink looks each slug up across the
  installed packages, as `rhx init --roles mechanic` already does, and refuses on an ambiguous slug; (b)
  `repo/role` refs — an exact relink, at the cost of a schema change to `actor.json` and to actor identity
  (the roleset hash is over slugs)
- **taken** — (a). identity is by slug repo-wide (a role slug is the identity); (b) forks the record's shape
  from every other actor's
- **rework** — clean
- **confidence** — 80%
- **verdict** — owed
