# S111 — every trigg has a `source`, `mech.yml` lists, and a role's cost has two halves

## .said

2026-12-28, on the shape of an entry:

> so why not standardize on source and have cron use source too? every: 'PT60S' ; and why in the yaml did we
> drop the array format and bring back the mandatory slug? didnt we standardize on the array format already

on the cost command:

> shouldnt this now list both the mech and boot cost?

> with an rhx roles boot cost as a separate entry for just the boot cost ?

on the keep:

> i mean, they're both just normal skills right? a keep just says 'we allow this skill to keep stuff alive',
> right? no special treatment;

> hmmm. keep should be separate though? i.e., multiple skills can launch the same keep?

> and make the updates we agreed upon already ; then lets evaluate the keep. especially if two skills both
> launch the pull watch daemon for example

> and clarify the keep vs skills behavior. the git.pull.watch example for example. multiple skills each launch
> it. or the keyrack unlock for example. that daemon is spawned by many skills which use rhx keyrack at some
> point in their chain. we need clear demonstrations of each scenario

on a role with no `mech.yml`:

> also, how do we ensure that the lack of a mech.yml blocks role releases, like the lack of a boot.yml does?
> i.e., extant role packages wont break consumers, but upon attempt to publish a role, it will? (and same for
> the .agent/repo=.this usage, only bites if you have declared one, and sets a default one like we already do
> if we do for boot.yml?)

## .settled

- a hook, a cron, and a sock each name what fires them in one field, `source`; a cron's is `{ every }`
- each trigg kind is a list in `mech.yml`, as in the build; `slug` is optional everywhere
- `rhx roles cost` shows a role's boot and its mechs; `rhx roles boot cost` and `rhx roles mech cost` show one
  half each
- the keep is open: a normal skill launches it, it is an entry apart from that skill, and several skills may
  launch one keep

## .landed

| what | where |
|---|---|
| `source` on every trigg, and the lists | F89, F91; the yield, points 0 and 1; `g001`, `g006`; the catalogs; each demo with a cron |
| the cost commands | F92; `g004`; the yield, `.the verbs` |
