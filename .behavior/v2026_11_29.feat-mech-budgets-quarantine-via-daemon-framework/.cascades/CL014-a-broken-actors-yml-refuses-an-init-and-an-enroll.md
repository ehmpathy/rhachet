---
from: repo-rules/i004/blocker.1
repo: ehmpathy/rhachet
task: null
hazardous: no
pointless: no
bothersome: no
---
# a broken `actors.yml` never stops an init or an enroll

no fault of a role blocks an init, an enroll, or a boot. one file still does: an `.agent/actors.yml` that is no valid yaml, names an actor no one
declares, has a circle of actors, or takes one from a package that isn't installed makes `rhx init` and `rhx enroll` exit 2, before their first
write. found on route `v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`.

- hazardous: no. it is as it was before that route, and each clone that is up is now told of it at its stop, with the cure
- pointless: no. one bad merge of that file leaves no way to start a clone in that repo
- bothersome: no. naught that the route built changes with it

**where**: `src/domain.operations/actor/manifest/`, `invokeInit`, `invokeEnroll`, and `init.actors-yml.acceptance.test.ts`, which pins each refusal

**the shape of the repair**:

- the last list of actors that read well is on disk already, in each actor's own dir. an init and an enroll go on with that, name the fault, and exit 0
- an actor with no dir yet can't be enrolled: that enroll alone says so, with the file and the line
- where the file never read well, an enroll starts with the roles that are linked, as in a repo with no `actors.yml`, and says so
- the pinned tests change on purpose: exit 0, and the same text as a named fault
- two more refusals of the same sort: a record of ambient foci of a wrong shape, and an enroll by an actor of its own where the repo actor's
  manifest is absent
