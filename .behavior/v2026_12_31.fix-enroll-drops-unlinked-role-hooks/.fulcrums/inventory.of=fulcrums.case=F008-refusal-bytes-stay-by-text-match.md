---
rework: clean
revoke: two-way
---
# F008 · the refusals of the check are asserted by header and leaked role, not by snapshot

- disputes: ergo-friction-hazards/i001/blocker.1
- the fork: snapshot the full helpful-errors render of each refusal in the `[case]` tests of the check, or keep the asserts by text match
- taken: keep them. the refusal is the check's own contract and is not changed here except by the `[case5]` clamp that `cf0b3aef` ships and by one word of the manifest-leak hint (it now names a manifest entry a rule; the snapshot of that hint moved with it), which asserts the class, the leaked role, the repo file, the hint and the absence of the home hint. the render carries absolute paths of a temp dir, so a snapshot needs a mask of each; the text match names the part that matters
- reachable: yes. a reshaped metadata block ships unseen
- rational: no. the fields are one typed payload, and a drift of a key breaks the match of the leaked role
- relevant: no. this pull adds no refusal; the acceptance test of the drop pins the refusal header and the leaked role for case 4
- rework: clean
- revoke: two-way
- confidence: 75%
- orphaned: none
- verdict: null
