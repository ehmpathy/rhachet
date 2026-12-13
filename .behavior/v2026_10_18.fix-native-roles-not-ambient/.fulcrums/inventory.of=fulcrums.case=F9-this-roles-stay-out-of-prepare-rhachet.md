# F9: `.this` roles stay out of `prepare:rhachet`

- **the case** — `rhx init --roles +mechanic` is also written into `package.json`'s `prepare:rhachet`, which
  every install replays as an absolute `rhx init --roles <packages>` (requirement case 1). what of a
  `+<.this role>`?
- **the fork** — (a) the `.this` slug stays out of `prepare:rhachet`; the tracked record alone holds it, and
  an absolute `--roles` list never drops a recorded `.this` role — only `-<.this role>` does; (b) the slug
  rides `prepare:rhachet` too, and an absolute list sets the `.this` ambient set exactly
- **taken** — (a). the record is already tracked and is the definition; two places that hold one choice
  drift. under (b), every extant `prepare:rhachet` (which names no `.this` role) would reset the record to
  `any` on each install
- **edge** — an absolute `rhx init --roles mechanic keyrack` that names a `.this` slug records it, as `+`
  would, and writes only the package slugs into `prepare:rhachet`
- **rework** — clean
- **confidence** — 80%
- **verdict** — owed
