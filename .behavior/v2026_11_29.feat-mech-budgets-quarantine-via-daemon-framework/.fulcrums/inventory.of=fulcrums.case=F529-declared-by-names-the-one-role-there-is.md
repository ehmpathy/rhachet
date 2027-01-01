---
disputes: ergo-snapshot-visual-blemishes/i002/nitpick.7
rework: clean
revoke: two-way
confidence: 80%
verdict: null
---
# F529: `declared by` names the role of a trigg whose skill is not found

- **the fork:** a trigg that invokes a skill no role has is listed with `declared by <role>`. a reviewer is surprised to see its own role there.
  (a) leave it out; (b) keep it
- **taken:** (b). a skill's address has its role in it. with no skill there is no address, so without this no word of the line says whose trigg it is
- **why not (a):** whoever mends it has to know which `mech.yml` to open, and would then have to search for it
- reachable: yes. a trigg with a misspelled skill
- rational: no. the words are true, and no reader is led to a wrong file
- relevant: no. no line of the vision is broken: the list is to say what is there, and whose
- baseless: no. checked `asRoleTriggTexts.ts`: a role is told where no skill's address tells it, which is so for a peer's skill and for none
- reckless: no. it is one line of text
- orphaned: no. none, naught is left to do
- **confidence:** 80%
- **where:** `src/domain.operations/mech/triggs/asRoleTriggTexts.ts`
- **verdict:** null
