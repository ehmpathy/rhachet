# F109 — a mech's address is its skill's

- **fork**: a mech is named by an address in place of `<repo>.<role>.<kind>.<slug>` (S138). (a) a scheme per kind:
  `skill://repo=x/role=y/skill=z`, `cron://repo=x/role=y/cron=z`; (b) one scheme for all five:
  `mech://repo=x/role=y/cron=z`; (c) only a skill has an address, and what ran it is said apart
- **taken**: (c), ruled by the wisher (S139, S141): `skill://repo=x/role=y/skill=z`. a schedule and a stream belong to
  no role, so there is no cron or sock of a role to name. what ran the skill keeps the name it already has:
  `cron://PT1H`, `sock://github.events`, `onStop`
- **why not (a) or (b)**: both name what isn't there. a role has no cron `z`; it has a skill `z`, registered
  on a schedule
- **why not the dotted form**: names carry dots (`eco.burn`), as does `repo=.this`, so it cannot be split back into its
  parts. it came from #888's marker file and was never weighed
- **the short form**: a skill's bare name works where only one role has it, else the refusal lists each address
- **rework**: clean — applied across the samples
- **confidence**: 95%
- **where**: every sample; the root catalog's `.identity`; the yield, point 5. what follows from it: F110, F111
- **verdict**: ruled 2026-12-29 (S141)
