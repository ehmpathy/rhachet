---
from: self
repo: ehmpathy/rhachet
task: null
hazardous: no
pointless: no
bothersome: no
---
# what a skill writes on stderr is lost where it exits 0

`rhx <skill>` reads a skill's stderr into memory, and prints it only where the skill fails. so what one that ends well has to warn of
reaches no one. it was so before this route too. found on route `v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`.

- hazardous: no. this route changes naught of it, and each failure still shows its stderr whole
- pointless: no. the line itself is small, but it adds output to every skill of every role, and hooks and snapshots of other repos read that
- bothersome: no. no part that this route made has to be redone for it

**where**: `src/domain.operations/invoke/executeSkill.ts`, after a run that ended well

**why it is not done here**: it changes what every caller of every skill sees, which is a release note of its own

**the shape of the repair**: write that stderr on as it comes, and keep a copy for the error. then a failed skill's words must not be
printed a second time by whoever catches that error. the tests: a skill that warns and exits 0; one that warns and fails, whose words come once
