---
disputes: arch-opport-decomposition/i003/nitpick.1, arch-opport-decomposition/i003/nitpick.2, arch-opport-decomposition/i003/nitpick.3, arch-opport-decomposition/i003/nitpick.4, arch-opport-decomposition/i003/nitpick.6
rework: clean
revoke: two-way
confidence: 87%
verdict: null
---
# F465: a part with one user is not taken out of it

- **the fork:** five functions could each give a part of their body a name or a file of its own, for some later user. do it now, or once there is one?
- **taken:** once there is one, as in F447. a dispute of each
- reachable: yes. each part is where the concern says it is
- rational: no. none of the five parts has a second user, and none is planned
- relevant: no. `rule.prefer.decomposable-architecture` itself says wet over dry: wait for 3 usages before an extract. no line of the wish or the criteria breaks
- baseless: no. each was read, with who calls it:
  - 1 `invokeAct`: it is `src/contract/cli/invokeAct.ts`, and its two inner operations and its write of a file are on main as they are here. this change only took its own lookup of a skill, and a `mode`, out of it. a move of the rest is a change of `act`, which this wish does not ask for
  - 2 `getPrepareCommand`: each of the three booleans has a name, and a comment is over the line that joins them. one place asks for the build first. its tests have each case of that prefix, by way of the command it gives
  - 3 `getOneBudgetOwed`: its round up is one line, `Math.max(…, Math.ceil(…))`. all three functions that the concern names take a named `input`, so the rule it cites is kept
  - 4 `getAllRoleFociOfPrepareRhachet`: the read and its catch are `getPackageJsonReadable` already, so what is left is the parse. one operation asks for it
  - 6 `execSaid`: one test file has it, and the concern itself says it is a note only
- orphaned: no. none, since a part is taken out by whoever needs it second
- **confidence:** 87%. how long is too long is a matter of taste
- **where:** the five files above
- **verdict:** null
