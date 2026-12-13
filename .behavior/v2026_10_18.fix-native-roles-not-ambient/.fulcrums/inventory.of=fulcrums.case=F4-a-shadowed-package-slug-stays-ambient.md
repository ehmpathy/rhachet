# F4: the record holds slugs, so a shadowed package slug stays ambient

- **the case** — a `.this/role=mechanic` with a `boot.yml` beside a package `mechanic`. the link keeps the
  `.this` ref (first seen per slug, `.this` first)
- **the first draft** — filter by repo: a `.this` ref is ambient only when recorded. 🔴 that drops
  `mechanic` from the ambient set, since the package ref lost the link and the `.this` ref is unrecorded —
  a package role leaves the ambient set, against the wish
- **taken** — the record holds slugs, and init writes the slug of every linked package dir, read before the
  per-slug dedupe. the filter is then one test: `rolesRecorded.includes(ref.role)`. a recorded slug is
  ambient whichever ref won its link, so no package slug ever drops out
- **rework** — clean. the contract gets simpler: no `repo` branch in the filter
- **confidence** — 85%. no repo is known to hold a shadow
- **verdict** — owed
