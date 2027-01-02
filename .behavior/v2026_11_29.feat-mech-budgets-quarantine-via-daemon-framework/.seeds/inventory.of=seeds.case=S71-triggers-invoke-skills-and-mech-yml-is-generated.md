# S71 — triggers invoke skills, and `mech.yml` is generated

## .said

so then, we have in the mech.yml only kinds of `skill,hook,sock,cron,keep`. only the skills that need
custom budgets are enumerated in mech.yml, the rest use the default. in that case, same for the hook,
sock, cron, and keep? i.e., only the adhoc budgets go into there? or the mods that are needed? or
should we enumerate all the hook,sock,cron,keep in there still. (cause the genRole operations already
enumerate the hooks, socks, crons, and keeps... but not in the .agent/ dir like the skills/* files do)

yeah socks are for subscriptions, crons are for schedules, each invokes skills

i think we should put all the kinds (other than skills, which are already elsewhere) in the generated
mech.yml; that way, mods are easy && roles are observable. right now, hooks are basically magic for
the consumer, which this would only propagate for socks and crons and keeps; [quotes the proposal: a
sparse `mech.yml` of overrides only, existence in the role's build, and two guards — `rhx init` refuses
a slug no mech declares, and a read prints each mech's effective budget and the layer that set it]

## .settled

a hook, a cron, and a sock are triggers; each invokes a skill. the role's build declares every mech,
and its `mech.yml` is generated from the build: every hook, cron, sock, and keep in full, a skill only
where it carries a budget. a consumer's mod is sparse; a mod slug no mech declares is refused.

## .landed

| where | what |
|---|---|
| F48 | ruled |
| the root catalog | `.declaration — the build is the source, mech.yml is its render` |
| the yield | item 0; the yaml example |
| F50 | the render's path, open |
