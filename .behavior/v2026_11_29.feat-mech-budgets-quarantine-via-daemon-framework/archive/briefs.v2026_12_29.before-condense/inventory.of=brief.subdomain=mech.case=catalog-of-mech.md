# brief: catalog.of=mech

- **path**: `briefs/behavior/domain=roles.mech/catalog.of=mech._.md`, with one member per kind, each
  in its own subdomain dir (`../domain=roles.mech.<kind>s/catalog.of=mech.kind=<kind>.md`)
- **teaches**:
  - the decomposition: a mech is a skill (the work) or a trigg (a hook, a cron, or a sock, each
    of which invokes a skill); a skill that leaves a process alive is a keeper
  - the declaration: one frame for every trigg. the role's build is the source; the role's `mech.yml` is
    generated from it, under `skills:` and `triggs:`; a consumer's mod is sparse
  - identity: a skill has an address, `skill://…`; a trigg has one by its kind (`hook://`, `cron://`, `sock://`), the
    same for every role, and is told apart by its `source` and `invoke`
  - who wakes each kind, with no daemon: `rhx`, the brain-cli, an os timer, an os socket or the clone
  - how mechs interact, and whose budget pays for each act
- **draws from**: the route's vision; F47 (no daemon), F48 (triggs invoke skills; generated
  `mech.yml`)- **status**: written
