---
from: self
repo: ehmpathy/rhachet
task: null
hazardous: no
pointless: no
bothersome: no
---
# a conflict in the hook manifest locks a clone out of every tool

the hook manifest is tracked by git, so a rebase can leave conflict marks in it. the dispatcher then refuses every tool call, as it should for a guard it
can't read. but it refuses the fix too, and its own text names that fix: "take either side, then run `npx rhx init --hooks`". so a clone that rebases
is stuck until a person does it in a terminal of their own. found on route `v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`, as it took main.

- hazardous: no. main behaves so today, this route changes naught of it, and it fails on the safe side
- pointless: no. which calls may pass while no guard can be read is a choice about safety, and needs its own tests
- bothersome: no. no part that this route made has to be redone for it

**where**: `bin/hooks.dispatch.sh`, where it reads the manifest and meets a conflict mark

**the shape of the repair**: either of

- let the calls pass that settle it, and no other: `rhx git.branch.rebase take`, `continue`, and `abort`, and `rhx init`. this branch does the same for a
  guard that broke
- or never let it conflict: each box renders the manifest from its roles at every init, so it need not be tracked
