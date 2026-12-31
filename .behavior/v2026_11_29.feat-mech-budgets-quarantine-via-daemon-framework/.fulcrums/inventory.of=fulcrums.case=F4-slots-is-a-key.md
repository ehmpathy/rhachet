# F4 — live runs of one mech are a budget key, `proc.live`

- **amended by F302**: the key, `proc.width` by now, counts per skill and trigg
- **fork**: many concurrent runs of one bounded skill (`git.crew.poll`, called by hooks, skills,
  cron runs) starve the box while each run is under its own budget. (a) a budget on live runs of one mech,
  refused past it and struck; (b) queue past it; (c) leave it to `mech.all` alone
- **taken**: (a), as `proc.live` in `mech.per` or a named mech. `mech.all` caps the role's sum, but
  one mech can still crowd out the rest of the role within it; a queue is a second daemon to watch
- **name**: `proc.live` (runs of this mech alive at once), not `slots` — the prior name read like a
  scheduler term and had to be explained
- **rework**: clean — one key and one count at run start
- **confidence**: 70% — the read is the nheuron incident `.agent/.reflect/incident.box-load-73-daemons-unquarantined.json`
  wide 5; whether a `proc.live` refusal counts as a strike is the weakest part (q12)
- **where**: dimensions axis I; inventory `conc.*`; `case=11`
- **verdict**: open — the rename is a best guess
