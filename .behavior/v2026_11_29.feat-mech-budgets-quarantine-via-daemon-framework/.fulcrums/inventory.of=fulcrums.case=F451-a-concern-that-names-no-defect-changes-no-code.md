---
disputes: arch-hazards-maintenance/i002/blocker.3, arch-hazards-maintenance/i002/nitpick.1, arch-hazards-maintenance/i002/nitpick.5, arch-hazards-maintenance/i002/nitpick.7, arch-hazards-maintenance/i002/nitpick.9, arch-hazards-maintenance/i002/nitpick.10, arch-hazards-maintenance/i002/nitpick.12, arch-hazards-behavior/i002/blocker.3
rework: clean
revoke: two-way
confidence: 92%
verdict: null
---
# F451: a concern that names no defect changes no code

- **the fork:** eight concerns end in their own "no defect", or show code that keeps the rule they cite. change that code anyway, or leave it?
- **taken:** leave it, a dispute of each
- reachable: no. none of them names a start that ends in a harm, and each place was read for one
- rational: no. no case was given, and none was found
- relevant: no. none names a line of the wish or the criteria that breaks
- baseless: no. each place was read:
  - maintenance blocker.3: "casts are allowed at external boundaries … so not a blocker", with an empty snippet. the cast is of the cli's own json, in a test
  - maintenance nitpick.1: `_input: Record<string, never>` is how an operation with no input keeps `(input, context)`, in 20 and more operations here
  - maintenance nitpick.5: "that is the boundary, so the exception applies". `raw` is a flag as commander hands it over
  - maintenance nitpick.7: "no real defect". the compiler refuses a cause with no arm, as the return type then lacks a value
  - maintenance nitpick.9: "so this is fine. Drop."
  - maintenance nitpick.10: "it satisfies the rule's intent". the regex is inside `asFaultOfActorsFile`, a transformer with a name
  - maintenance nitpick.12: "None block", with an empty snippet. the comments it cites name dated incidents and issues, which last
  - behavior blocker.3: names no function with positional args, and the one its snippet shows takes one named `input`
- orphaned: no. none, since no work is left behind
- **confidence:** 92%. two of these were graded blockers, and a later round may say what was meant
- **where:** the places above
- **verdict:** null
