---
from: ergo-snapshot-visual-blemishes/i003/gate.nitpick.1, quarantine.nitpick.3
repo: ehmpathy/rhachet
task: null
hazardous: no
pointless: no
bothersome: no
---
# the contract blocks of the blueprint drift from the code, and three json answers have no snapshot

the blueprint names the keeper-box field `caps`, and the code names it `binds` and adds `least`. it has `act: 'set' | 'lifted'` where the code has `'struck'` too, and `MechInvocationRefusedCause` lacks `'unknown'`. the contract blocks of the blueprint for `MechQuarantineRecord` and `MechInvocationRefusedCause` are synced in this change. what is left is the json of `quarantine del --mode apply`, of an empty `quarantine get`, and of an empty `roles skills keepers get` has no snapshot.

- hazardous: no. the code is the contract that ships, and the blueprint is a record of the design
- pointless: no. a reader who audits the blueprint meets the three contradictions
- bothersome: no. no part that this route made has to be redone for it

**where**: `.behavior/v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework/3.3.1.blueprint.product.yield.md`, `src/contract/cli/invokeRolesMechQuarantine.integration.test.ts`, `blackbox/cli/roles.skills.keepers.acceptance.test.ts`

**why it is not done here**: the blueprint is long, and a sync of it is its own pass. an empty `get` needs a home of its own: the grove scope of the suite is shared by its cases, so a quarantine of one case shows in the next, and the test for an empty json answer needs a fresh home

**the shape of the repair**: sync each contract block by the shipped types. give the quarantine suite a home per case, then snap the three json answers
