---
from: ergo-snapshot-visual-blemishes/i003/budget.nitpick.1, dispatch.nitpick.2, init.nitpick.1, manifest.nitpick.3
repo: ehmpathy/rhachet
task: dropped. done in this change
hazardous: no
pointless: no
bothersome: no
---
# one fact is told in two words in a few texts of mech

`why =` is the label of each cause in about 110 lines of snapshots, while the json and the flag of a quarantine say `reason`. `timeoutFloorSeconds` carries the wire figure, and the name says floor. the stop notice of an init names a cron by its skill and a hook by its invoke. `asRoleMechsReadout` names a skill by its address in one branch and by its name in another.

- hazardous: no. each is a word that a reader meets twice, and none binds a limit or hides a fault
- pointless: no. a reader of the outputs side by side meets the two words
- bothersome: no. no part that this route made has to be redone for it

**where**: `src/domain.operations/mech/quarantine/asMechQuarantineReadout.ts` and its peers that print `why =`, `src/domain.operations/brains/dispatch/constants.ts`, `src/domain.operations/mech/notices`, `src/domain.operations/mech/sync/asRoleMechsReadout.ts`

**why it is not done here**: a rename of `why =` reflows about 110 lines of snapshots, the bash of the hook dispatcher, and each notice. it is a change of its own, with a release note

**the shape of the repair**: pick the one word for each fact, change each emitter and each snapshot in one pass, and search every test regex and brief for the old word
