# brief: howto.debounce-a-skill

- **path**: `briefs/behavior/domain=roles.mech.triggs/howto.debounce-a-skill.md`
- **teaches**:
  - two triggs (a hook on each turn, a cron on a clock) that invoke one skill
  - a lock in the skill as the debounce: two calls at once are serial, so no count is lost and no
    compose runs twice
  - why the hook only counts and the cron composes: a turn's stop never waits on the work
  - when a sock earns its place: only for events from outside rhachet's own mechs
- **draws from**: F47, F48; the cron and hook catalogs
- **status**: written; its mark sits in the skill's dir under `.agent/.cache` (F85)
